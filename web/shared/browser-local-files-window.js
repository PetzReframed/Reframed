// File Manager is the shared file explorer for Petz, Oddballz and Babyz.
// The folder tree changes the visible list without moving files in the game's storage. Left, the folders; right, the rows of the chosen folder, one line each (a check
// box column, Name, Type, Size and a status column), under a header. Above them Upload..., Download, Rename and
// Delete; below them the chosen folder's note, a status line (which a progress line replaces while something runs),
// the drop area, the list of what happened to each added file, the usage line, the game's own summary where it gives
// one, and, for a game that has one, the footer with Reload game. The caption's X and Escape close the window.
// What the window does by itself:
// - Loose files are read one at a time, at most LOCAL_FILES_AT_ONCE in one go. Folders and archives have their own limits,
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
//   An optional link {to, matches} shows a filtered view of another category with that category's file actions.
//   A linkedOnly category appears only through these links.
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
//   - fileKey(entry): the stable file identity used by the optional folder tree, including the extension.
//   - acceptsDirectory(folder) and addDirectory(name,files,conflicts): import a single set from immediate children.
//   - check(entry): true or false for a ticked or unticked box, null for no box; pressed(entry, {boxed, twice}): the
//     row was clicked (boxed: on its box, twice: twice within half a second); space(entry): Space, true when taken.
//   - keyRefused(entry, key): Delete, F2 or Enter on a row; true when the game said why not.
//   - downloads(folder), renames(folder), deletes(folder): false where the folder has no such action.
//   - addBegin(names), addFile(file, bytes, conflicts), addEnd(): one group of an Upload or drop. The names include
//     files whose bytes may fail to load, so companion files can still be recognized. addFile stores the file
//     or pushes {found, key, mine, game} to conflicts; a throw is the file's refusal. keep(found, replace): stores a
//     conflict the player answered Replace to. replaceQuestion(question): its text (default: the two sentences).
//   - deletesMultiple(folder): opt in to one confirmation for selected files, each removed with its usual safeguards.
//   - askDelete(entries): true when the game asks (or refuses) by itself; deleteQuestion(question): the text; remove(question):
//     deletes and returns status text, or returns {confirm} for a separate permanent deletion question.
//     rename(entry, typed, folder), read(entry): likewise ({name, bytes, done: the
//     game's own sentence for the finished download, or none}).
//   - opened(folder): the row chosen when a folder is opened (default none); pending(): changes wait for a reload;
//     usage(): the usage line.
import {classicPortPanel,classicPushButton,classicOptionsFooter} from './browser-classic-dialog-style.js';
import {BROWSER_GAME_TOP} from './browser-game-area.js';
import {createBrowserI18n} from './browser-i18n.js';
import {archive,droppedFiles,prepareFileImport,importGroups} from './browser-file-import.js';
import {LocalFileError} from './browser-local-files-core.js';
import {createFileList,fileOption,selectFileOption,fileListDestination,localFilesSize} from './browser-file-list.js';
export {localFilesSize};
const MiB=1024*1024;
export const LOCAL_FILES_AT_ONCE=32,LOCAL_FILES_RESULTS_KEPT=16;
export function createLocalFilesWindow({container,tree=null,folders:listed=[],bounds,openStore,download=null,tool=null,folderActions=[],topTool=null,summary=null,reload:reloads=true,restart=null,running=()=>true,place:reopened=()=>null,refusal,session,introKey='localFiles.intro',i18n=createBrowserI18n(),onError=()=>{}}={}){
 if(!container?.ownerDocument)throw TypeError('File Manager requires a DOM container.');
 const {t}=i18n,doc=container.ownerDocument,view=doc.defaultView;let active=null;
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const megabytes=n=>(Math.max(0,n)/MiB).toFixed(1),size=n=>localFilesSize(t,n);
 function close(){const p=active;if(!p)return true;active=null;p.stopWatching?.();p.stopPreview?.();try{p.store?.close();}catch{}p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();return true;}
 // place: what a Reload game left, to open the window as it was; null for a plain open.
 async function open(place=null){
  close();tree?.reload();const back=reopened(place);
  const previous=doc.activeElement,overlay=node('div'),{dialog,body}=classicPortPanel(doc,t('localFiles.title'),close,t('dialog.closeWindow'));
  overlay.dataset.browserOptions='local-files';dialog.style.width='760px';dialog.dataset.fileManager='true';
  Object.assign(overlay.style,{position:'absolute',inset:`${BROWSER_GAME_TOP}px 0 0`,zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'transparent'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',t('localFiles.title'));dialog.tabIndex=-1;
  // A parent groups categories for navigation only. Each child still owns
  // its uploads, folder tree and links to the editor.
  const categories=listed.filter(f=>!f.linkedOnly),roots=categories.filter(f=>!f.parent);
  const byId=new Map(listed.map(f=>[f.id,f]));
  const children=new Map(categories.filter(f=>f.parent).map(f=>['category/'+f.id,f]));
  const links=new Map(categories.filter(f=>f.link).map(f=>['link/'+f.id,{from:f.id,...f.link}]));
  const restored=back&&(categories.some(f=>f.id===back.folder)||links.get(back.subfolder)?.to===back.folder);
  const p={overlay,dialog,previous,root:false,subfolder:restored?back.subfolder??'':'',store:null,busy:false,rows:[],folder:restored?back.folder:roots[0].id,chosen:null,question:null,renaming:null,results:back?.results??[],adding:false,next:null,loaded:false,drawn:0,ticking:null,clicked:null};
  let hooks=null;
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  const alive=()=>active===p,controls=[];
  const button=(label,action,allowed=()=>true)=>{const b=classicPushButton(doc,label);controls.push({element:b,allowed});b.addEventListener('click',()=>{if(!b.disabled&&alive())void action();});return b;};
  const row=(...children)=>{const r=node('div');Object.assign(r.style,{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'6px',margin:'6px 0'});r.append(...children);return r;};
  // A directory is a display row only. File actions still receive the game's own entry.
  let directories=[],catalog=[];
  // Bundled rows have stable virtual parents outside the player's writable folder tree.
  const original=entry=>entry.status==='original'||entry.status==='host';
  const linked=()=>{const link=links.get(p.subfolder);return link?.to===p.folder?link:null;};
  const parentFolder=()=>linked()?.from??p.folder;
  const base=id=>children.has(id)||id==='base'||id.startsWith('base/')||id.startsWith('pack/')||links.has(id);
  const fixed=entry=>entry.directory?base(entry.directory):entry.fixed||original(entry)||Boolean(entry.inside);
  // Game hooks expect a single chosen file. Keep that contract separate from
  // the range anchor and the keyboard cursor, which can be on an unselected row.
  let group=null,anchor=null,cursor=null,visibleRows=[];
  const chosen=()=>p.root||!p.chosen?null:directories.find(e=>e.id===p.chosen)??hooks.entries(p.folder).find(e=>e.id===p.chosen)??null;
  const picked=id=>group?group.has(id):id===p.chosen;
  const targets=()=>visibleRows.filter(entry=>picked(entry.id));
  const multipleKey=e=>e.ctrlKey||e.metaKey;
  function single(id){
   group=null;cursor=null;p.chosen=anchor=id;
  }
  function selection(ids,at){
   group=ids.size>1?ids:null;p.chosen=group?null:ids.values().next().value??null;
   cursor=at;p.expanded=null;p.clicked=null;p.ticking=null;
  }
  function extend(id,event){
   const ids=new Set(targets().map(row=>row.id));
   if(event.shiftKey){
    anchor??=p.chosen??visibleRows[0].id;
    const start=visibleRows.findIndex(row=>row.id===anchor),end=visibleRows.findIndex(row=>row.id===id);
    if(!multipleKey(event))ids.clear();
    for(const row of visibleRows.slice(Math.min(start,end),Math.max(start,end)+1))ids.add(row.id);
   }else{
    anchor=id;
    if(ids.has(id))ids.delete(id);else ids.add(id);
   }
   selection(ids,id);render();focusList();
  }
  const folderName=id=>t('localFiles.folder.'+id),caption=key=>t('localFiles.explorer.'+key);
  const category=()=>tree?.category(p.folder),fileKey=entry=>hooks.fileKey?.(entry)??hooks.rowName?.(entry)??entry.name;
  const history=[],future=[];
  const location=()=>({folder:p.root?null:p.folder,subfolder:p.subfolder,chosen:p.chosen,expanded:p.expanded,scroll:list.scrollTop});
  function navigate(folder,subfolder='',restore=null){
   if(p.busy||p.question||p.renaming)return;
   if(dialog.dataset.fileDrawer)setDrawer('');
   const child=children.get(subfolder);
   if(child&&child.parent===folder){folder=child.id;subfolder='';}
   folder=links.get(subfolder)?.to??folder;
   if(!restore){
    if((p.root?null:p.folder)===folder&&p.subfolder===subfolder)return;
    history.push(location());future.length=0;
   }
   p.root=folder===null;
   if(!p.root)p.folder=folder;
   p.subfolder=subfolder;p.expanded=restore?.expanded??null;p.clicked=null;p.scrollTo=null;
   single(p.root?null:restore?.chosen??hooks.opened?.(folder)??null);
   list.scrollTop=restore?.scroll??0;render(true);
  }
  function revealFolder(){
   const selected=folders.querySelector('[aria-selected=true]');
   if(selected?.getBoundingClientRect){
    const item=selected.getBoundingClientRect(),area=folders.getBoundingClientRect();
    const last=[...children.values()].filter(f=>f.parent===parentFolder()).at(-1);
    const bottom=last?folders.querySelector('[data-local-files-folder="'+last.id+'"]').getBoundingClientRect().bottom:item.bottom;
    folders.scrollTop+=Math.min(0,item.top-area.top)||Math.max(0,Math.min(bottom,item.top+area.height)-area.bottom);
   }
  }
  function travel(from,to){
   if(!from.length||p.busy||p.question||p.renaming)return;
   const target=from.pop();to.push(location());navigate(target.folder,target.subfolder,target);
  }
  function path(){
   const all=catalog,parts=[];let id=p.subfolder;
   while(id){const item=all.find(row=>row.id===id);if(!item){p.subfolder='';return [];}parts.unshift(item);id=item.parent;}
   return parts;
  }
  const up=()=>p.subfolder?navigate(parentFolder(),path().at(-2)?.id??''):navigate(byId.get(p.folder)?.parent??null);
  const available=()=>p.loaded&&!p.question&&!p.renaming;
  // Whether the chosen row has a file and its folder the action (downloads, renames, deletes).
  const can=what=>{const entry=chosen();return !p.question&&!p.renaming&&entry&&(what==='downloads'||!fixed(entry))&&(entry.directory?what!=='downloads':Boolean(entry.key)&&hooks[what]?.(p.folder)!==false);};
  // Select All includes folder shortcuts. A group delete never enters a folder.
  const deleteFiles=()=>hooks.deletesMultiple?.(p.folder)?targets().filter(entry=>!entry.directory&&!fixed(entry)):[];
  const canDelete=()=>group?available()&&hooks.deletes?.(p.folder)!==false&&deleteFiles().length>0:can('deletes');
  // Virtual categories can organize existing entries without accepting uploads.
  const canUpload=()=>p.root||listed.find(f=>f.id===p.folder)?.uploads!==false;
  // Places that never change size. stack(): elements that share one place, which is as tall as the tallest of them;
  // show() leaves one of them visible. lines(): a fixed number of text lines, scrolling inside.
  const stack=(...children)=>{const s=node('div');Object.assign(s.style,{display:'grid'});for(const c of children){c.style.gridArea='1 / 1';c.style.minWidth='0';s.append(c);}return s;},show=(element,on)=>{element.style.visibility=on?'visible':'hidden';},lines=(element,count)=>Object.assign(element.style,{boxSizing:'content-box',height:count+'lh',overflowY:'auto',overflowWrap:'anywhere'});
  // The toolbar.
  const fileInput=node('input');fileInput.type='file';fileInput.multiple=true;fileInput.hidden=true;fileInput.setAttribute('aria-label',t('localFiles.upload.label'));
  const uploadButton=button(t('localFiles.action.upload'),async()=>fileInput.click(),canUpload),downloadButton=button(t('localFiles.action.download'),()=>save(),()=>typeof download==='function'&&can('downloads')),renameButton=button(t('localFiles.action.rename'),async()=>askRename(),()=>can('renames')),deleteButton=button(t('localFiles.action.delete'),async()=>askDelete(),canDelete);
  fileInput.addEventListener('change',()=>{const files=[...(fileInput.files??[])];fileInput.value='';if(files.length&&alive())void add(files);});
  const nav=(key,action,allowed=available)=>{const b=button(caption(key),action,allowed);b.dataset.fileNav=key;b.style.minWidth='0';b.title=b.textContent;return b;};
  const backward=nav('back',()=>travel(history,future),()=>available()&&history.length>0);
  const forward=nav('forward',()=>travel(future,history),()=>available()&&future.length>0);
  const parent=nav('up',up,()=>available()&&!p.root),refreshButton=nav('refresh',()=>run(async()=>{tree?.reload();}));
  const address=node('div'),count=node('span'),addressBar=row(node('span',caption('address')),address,count),navigation=row(backward,forward,parent,refreshButton);
  address.className='nd-sunken nd-scroll';address.setAttribute('role','navigation');address.setAttribute('aria-label',caption('address'));
  Object.assign(address.style,{background:'#fff',flex:'1 1 100px',minWidth:'0',display:'flex',alignItems:'center',padding:'2px 4px',overflowX:'auto'});
  function breadcrumbs(){
   address.replaceChildren();
   function crumb(text,folder,subfolder='',current=false){
    const item=node('button',text);item.type='button';item.dataset.fileCrumb='true';
    if(current)item.setAttribute('aria-current','page');
    if(folder)dropTarget(item,subfolder);
    item.addEventListener('click',()=>navigate(folder,subfolder));address.append(item);
   }
   crumb(caption('root'),null,'',p.root);
   if(!p.root){
    const parts=path(),folder=parentFolder(),parent=byId.get(folder)?.parent;
    if(parent)crumb(folderName(parent),parent);
    crumb(folderName(folder),folder,'',!parts.length);
    for(const part of parts)crumb(part.name,p.folder,part.id,part.id===p.subfolder);
   }
   address.scrollLeft=address.scrollWidth;
  }
  const folderInput=node('input');folderInput.type='file';folderInput.multiple=true;folderInput.webkitdirectory=true;folderInput.hidden=true;
  const uploadFolder=tree?button(t('localFiles.action.uploadFolder'),async()=>folderInput.click(),canUpload):null;
  folderInput.addEventListener('change',()=>{
   const files=Array.from(folderInput.files??[]);folderInput.value='';
   if(files.length&&alive())void add(files);
  });
  const toolbar=row(uploadButton,...(tree?[uploadFolder]:[]),downloadButton,renameButton,deleteButton,fileInput);toolbar.dataset.localFilesToolbar='true';toolbar.style.margin='0 0 6px';
  const createButton=tree?nav('newFolder',()=>askRename(true),()=>available()&&!p.root&&!byId.get(p.folder)?.fixed&&!base(p.subfolder)):null;
  const moveButton=tree?nav('moveTo',askMove,()=>{
   const entries=targets();
   return available()&&!linked()&&entries.length&&!entries.some(fixed)&&(Boolean(p.subfolder)||category().list().some(item=>!item.parent&&!picked('directory:'+item.id)));
  }):null;
  if(tree)toolbar.append(createButton,moveButton);
  const applies=action=>!p.root&&(Array.isArray(action.folder)?action.folder.includes(p.folder):p.folder===action.folder);
  const folderButtons=folderActions.map(action=>{
   const control=button(action.label,()=>action.open(control,{add,run,alive,node,overlay,entry:chosen()}),()=>available()&&applies(action)&&(!action.allowed||action.allowed(chosen())));
   return control;
  });
  // Each folder offers at most one extra command. Reserve the widest label so the toolbar wraps consistently.
  if(folderButtons.length)toolbar.append(stack(...folderButtons));
  const extra=tool?.(doc)??null;if(extra){extra.style.marginLeft='auto';toolbar.append(extra);} //a game's own control, at the toolbar's other end
  // Narrow windows reuse the desktop commands and the same folder selection.
  const disclosure=key=>{
   const b=button(caption(key),()=>setDrawer(dialog.dataset.fileDrawer===key?'':key),available);
   b.dataset.fileToggle=key;b.setAttribute('aria-expanded','false');return b;
  };
  const folderToggle=disclosure('folders'),actionToggle=disclosure('actions');
  function setDrawer(key){
   dialog.dataset.fileDrawer=key;
   for(const b of [folderToggle,actionToggle])b.setAttribute('aria-expanded',String(key===b.dataset.fileToggle));
   body.scrollTop=0;
  }
  navigation.dataset.fileNavigation='true';uploadButton.dataset.fileUpload='true';
  const tools=row(folderToggle,navigation,toolbar,actionToggle);tools.dataset.fileTools='true';toolbar.style.margin='0';toolbar.style.flex='1 1 auto';
  navigation.style.margin='0';addressBar.style.margin='0 0 5px';toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label',caption('actions'));
  for(const b of [uploadButton,downloadButton,renameButton,deleteButton])b.style.minWidth='0';
  const banner=node('div'),bannerText=node('span',t('localFiles.pending'));banner.dataset.localFilesBanner='true';banner.setAttribute('role','status');Object.assign(banner.style,{display:'flex',alignItems:'center',gap:'6px',padding:'2px 6px',background:'#ffffe1',border:'1px solid #000'});bannerText.style.flex='1 1 auto';banner.append(bannerText);
  // The two panes: list boxes whose rows are buttons.
  const panes=node('div'),folders=node('div'),right=node('div');
  const CHECK='0 0 17px';
  const {list,header,appendCells}=createFileList(node,t,[['name','1 1 190px'],['type','0 1 62px'],['size','0 0 50px'],['status','0 1 215px']],CHECK);
  Object.assign(panes.style,{position:'relative',display:'flex',flexWrap:'wrap',gap:'6px',alignItems:'stretch'});Object.assign(right.style,{flex:'1000 1 300px',minWidth:'0',display:'flex',flexDirection:'column'});
  folders.className='nd-list nd-sunken nd-scroll';folders.setAttribute('role','listbox');folders.setAttribute('aria-label',t('localFiles.folders'));folders.dataset.localFilesFolders='true';Object.assign(folders.style,{flex:'1 0 140px',minWidth:'0',height:'201px',overflowY:'auto',display:'flex',flexDirection:'column',boxSizing:'border-box'});
  list.dataset.localFilesList='true';list.style.height='224px';
  for(const box of [folders,list])for(const type of ['pointerdown','wheel','keydown','touchstart'])box.addEventListener(type,()=>{p.scrollTo=null;},{passive:true}); //the player moves a list: a reopened window stops putting it back
  // The check box column, as wide in every folder; a click on a box selects its row and ticks it (the row's own click
  // runs next).
  const checked=entry=>entry.directory?hooks.folderCheck?.(entry.directory,entry.files):hooks.check?.(entry);
  const toggleGroup=()=>hooks.folderSpace?.(null,targets());
  const toggle=entry=>entry.directory?hooks.folderSpace?.(entry.directory,entry.files):hooks.space?.(entry);
  const box=entry=>{const c=node('span');c.dataset.column='check';Object.assign(c.style,{flex:CHECK,display:'flex',alignItems:'center',minWidth:'0'});const on=checked(entry);if(on==null)return c;
   if(entry.directory)c.title=caption(on?'disableFolder':'enableFolder');
   const mark=node('span');mark.className='nd-box';mark.style.margin='0';c.className='nd-check';c.setAttribute('aria-checked',String(on));c.dataset.localFilesCheck=String(on);c.append(mark);c.addEventListener('click',()=>{p.ticking=entry.id;});return c;};
  const sidebar=node('div'),heading=node('div',caption('folders'));sidebar.dataset.fileSidebar='true';sidebar.append(heading,folders);
  Object.assign(sidebar.style,{flex:'1 1 164px',minWidth:'0',display:'flex',flexDirection:'column'});
  folders.style.flex='1 1 auto';right.append(list);panes.append(sidebar,right);
  // One note per folder in one place, as tall as the longest; the chosen folder's is the one shown. A folder that
  // takes files ends its note with a short "What files work?" line; the full rules are in the refusal sentences.
  const notes=new Map(listed.map(f=>{const n=node('p',f.accepts?t('localFiles.note.'+f.id):t('localFiles.unsupported.'+f.unsupported));Object.assign(n.style,{margin:'0',whiteSpace:'normal'});n.dataset.supported=String(Boolean(f.accepts));
   if(f.accepts){const works=node('span'),label=node('b',t('localFiles.works'));works.dataset.localFilesWorks='true';Object.assign(works.style,{display:'block',marginTop:'2px',color:'#404040'});label.style.color='#000';works.append(label,' '+t('localFiles.works.'+f.id));n.append(works);}return[f.id,n];})),noteArea=stack(...notes.values());noteArea.style.margin='4px 0 0';
  const option=(label,selected,choose,disclosure)=>fileOption(node,label,selected,event=>{if(alive())choose(event);},disclosure);
  function selectRow(target){
   p.clicked=null;target.focus();
   if(target.getAttribute('aria-selected')!=='true'&&target.getAttribute('aria-pressed')!=='true'){
    target.click();p.clicked=null;
   }
  }
  const move=(box,e)=>{
   const rows=[...box.querySelectorAll(box===list?'[data-local-files-row]':'[role=option]')],at=rows.indexOf(doc.activeElement);
   const to=fileListDestination(e.key,box,header,rows,at);
   if(to<0)return false;
   e.preventDefault();
   if(box===list&&e.shiftKey)extend(visibleRows[to].id,e);
   else if(box===list&&multipleKey(e)){
    anchor??=p.chosen??visibleRows[Math.max(0,at)].id;cursor=visibleRows[to].id;
    p.clicked=null;render();focusList();
   }else if(box===list&&(group||cursor)){
    p.clicked=null;rows[to].click();p.clicked=null;focusList();
   }else selectRow(rows[to]);
   return true;
  };
  folders.addEventListener('keydown',e=>{
   if(e.altKey||move(folders,e))return;
   if(e.key==='ArrowRight'||e.key==='Enter'){
    e.preventDefault();
    const first=!p.chosen&&!group&&list.querySelector('[data-local-files-row]');
    if(first)selectRow(first);else focusList();
   }
  });
  list.addEventListener('keydown',e=>{
   if(p.root||e.altKey)return;
   if(e.target?.closest?.('[data-local-files-details],[data-sound-preview]'))return;
   if(p.busy||!available()||move(list,e))return;
   if(e.key==='ArrowLeft'){e.preventDefault();if(folderToggle.offsetWidth)setDrawer('folders');folders.querySelector('[aria-selected=true]')?.focus();return;}
   if(e.key===' '&&visibleRows.length){
    if(e.repeat){e.preventDefault();return;}
    if(multipleKey(e)||e.shiftKey){e.preventDefault();extend(cursor??p.chosen??visibleRows[0].id,e);return;}
    if(cursor&&!picked(cursor)){
     e.preventDefault();anchor=cursor;selection(new Set([cursor]),cursor);render();focusList();return;
    }
   }
   if(group){
    if([' ','Delete','F2','Enter'].includes(e.key))e.preventDefault();
    if(e.key===' ')toggleGroup();
    if(e.key==='Delete')askDelete();
    return;
   }
   const entry=chosen();
   if(e.key===' '&&entry&&e.target?.getAttribute?.('aria-expanded')!==null&&!entry.directory&&hooks.check?.(entry)==null&&e.target?.dataset?.localFilesRow!==undefined){e.preventDefault();e.target.click();return;}
   if(e.key===' '&&entry&&toggle(entry)===true){e.preventDefault();return;}
   if(!entry||!['Delete','F2','Enter'].includes(e.key))return;e.preventDefault();
   if(e.key==='Enter'&&entry.collection){navigate(p.folder,entry.collection);return;}
   if(entry.directory){
    if(e.key==='Enter')navigate(p.folder,entry.directory);else if(e.key==='F2')askRename();else askDelete();
    return;
   }
   if(hooks.keyRefused?.(entry,e.key)===true)return;
   if(!entry.key){message(t('localFiles.readonly'));return;}
   if(e.key==='Delete')askDelete();else if(e.key==='F2')askRename();else void save();
  });
  // A question (delete, replace) and the rename box: one at a time, laid over the top of the lists.
  const question=node('div'),questionText=node('span'),questionButtons=node('span');question.dataset.localFilesConfirm='true';question.setAttribute('role','alertdialog');question.setAttribute('aria-label',t('localFiles.title'));Object.assign(question.style,{display:'none',position:'absolute',left:'0',right:'0',top:'0',zIndex:'3',boxSizing:'border-box',maxHeight:'100%',overflowY:'auto',flexWrap:'wrap',alignItems:'center',gap:'6px',padding:'4px 6px',background:'#ffffe1',border:'1px solid #000',boxShadow:'1px 1px 0 #000'});Object.assign(questionText.style,{flex:'1 1 240px',whiteSpace:'pre-wrap',overflowWrap:'anywhere'});Object.assign(questionButtons.style,{display:'flex',gap:'6px',flexWrap:'wrap'});question.append(questionText,questionButtons);
  const renameRow=node('div'),renameLabel=node('span'),renameInput=node('input'),renameOk=button(t('localFiles.action.ok'),()=>rename()),renameCancel=button(t('localFiles.action.cancel'),async()=>{p.renaming=null;render();focusList();});renameRow.dataset.localFilesRename='true';Object.assign(renameRow.style,{display:'none',position:'absolute',left:'0',right:'0',top:'0',zIndex:'3',boxSizing:'border-box',maxHeight:'100%',overflowY:'auto',flexWrap:'wrap',alignItems:'center',gap:'6px',padding:'4px 6px',background:'#ffffe1',border:'1px solid #000',boxShadow:'1px 1px 0 #000'});
  renameInput.type='text';renameInput.className='nd-edit nd-sunken';renameInput.maxLength=bounds.nameLength;renameInput.spellcheck=false;Object.assign(renameInput.style,{flex:'1 1 160px',height:'21px',minWidth:'0'});Object.assign(renameLabel.style,{flex:'0 1 auto',overflowWrap:'anywhere'});const moveList=node('select');moveList.className='nd-combo';moveList.hidden=true;moveList.setAttribute('aria-label',caption('moveTo'));Object.assign(moveList.style,{flex:'1 1 160px',minWidth:'0',maxWidth:'100%'});
  renameRow.append(renameLabel,renameInput,...(tree?[moveList]:[]),renameOk,renameCancel);controls.push({element:renameInput,allowed:()=>true});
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
  first.dataset.fileInfo='true';addressBar.dataset.filePath='true';
  body.append(first,tools,addressBar,panes,noteArea,statusArea,drop,results,usage,...(below?[below]:[]));
  dialog.append(classicOptionsFooter(doc,t,{row:footer,keep:close,hint:'localFiles.help'}));
  Object.assign(footer.style,{margin:'0',padding:'6px 10px 9px',maxHeight:'35%',overflowY:'auto',flex:'none'});
  overlay.addEventListener('keydown',e=>{e.stopPropagation();
   if(multipleKey(e)&&!e.altKey&&e.key?.toLowerCase()==='a'&&available()&&!p.busy&&visibleRows.length&&
      !['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName)&&!e.target?.closest?.('[data-local-files-details]')){
    e.preventDefault();if(e.repeat)return;
    const all=visibleRows.every(row=>picked(row.id)),at=cursor??p.chosen??visibleRows[0].id;
    anchor=at;selection(new Set(all?[]:visibleRows.map(row=>row.id)),at);render();focusList();return;
   }
   if(e.key==='Escape'&&dialog.dataset.fileDrawer&&folderToggle.offsetWidth&&!menu){
    e.preventDefault();const toggle=dialog.dataset.fileDrawer==='folders'?folderToggle:actionToggle;setDrawer('');toggle.focus();return;
   }
   if(e.key==='Escape'&&group&&available()&&!p.busy){e.preventDefault();selection(new Set(),cursor);render();focusList();return;}
   if(e.ctrlKey&&e.shiftKey&&e.key?.toLowerCase()==='n'&&createButton){e.preventDefault();createButton.click();return;}
   const shortcut=e.altKey&&!['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName)?{ArrowLeft:backward,ArrowRight:forward,ArrowUp:parent}[e.key]:e.key==='F5'?refreshButton:null;
   if(shortcut){e.preventDefault();shortcut.click();return;}
   if(e.key==='Escape'){e.preventDefault();if(p.question&&!p.busy)answer(false);else if(p.renaming){p.renaming=null;render();focusList();}else close();return;}
   if(e.key==='Tab'){const elements=[...dialog.querySelectorAll('button,input,select,textarea,[tabindex="0"]')].filter(x=>!x.disabled&&!x.hidden&&x.tabIndex!==-1&&x.offsetParent!==null&&view.getComputedStyle(x).visibility!=='hidden');if(!elements.length){e.preventDefault();dialog.focus();return;}const first=elements[0],last=elements.at(-1);if(e.shiftKey&&(doc.activeElement===first||doc.activeElement===dialog)){e.preventDefault();last.focus();}else if(!e.shiftKey&&(doc.activeElement===last||doc.activeElement===dialog)){e.preventDefault();first.focus();}}});
  // Context actions invoke the same buttons as the toolbar, including each game's permissions.
  let menu=null;
  function hideMenu(){menu?.remove();menu=null;}
  overlay.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target))hideMenu();});
  function context(e,entry=null){
   e.preventDefault();e.stopPropagation();
   if(!available()||p.busy)return;
   hideMenu();p.clicked=null;
   if(entry){
    if(!picked(entry.id))single(entry.id);else cursor=entry.id;
    render();
   }
   const anchor=list.querySelector('[data-file-cursor]')??list;
   menu=node('div');menu.dataset.fileMenu='true';menu.setAttribute('role','menu');
   menu.setAttribute('aria-label',entry?t('localFiles.explorer.menu',{name:entry.name}):caption('actions'));
   const items=[];
   function item(label,action){
    const b=node('button',label);b.type='button';b.setAttribute('role','menuitem');b.tabIndex=-1;
    b.addEventListener('click',()=>{hideMenu();focusList();action();});
    items.push(b);menu.append(b);
   }
   if((entry?.directory||entry?.collection)&&!group)item(caption('open'),()=>navigate(p.folder,entry.directory??entry.collection));
   else if(entry&&!group){
    if(anchor.getAttribute?.('aria-expanded')!=null)item(caption(p.expanded===entry.id?'collapse':'details'),()=>anchor.click());
   }
   const on=entry&&(group?hooks.folderCheck?.(null,targets()):checked(entry));
   if(typeof on==='boolean')item(caption(entry.directory&&!group?(on?'disableFolder':'enableFolder'):(on?'untick':'tick')),()=>group?toggleGroup():toggle(entry));
   for(const action of entry?[downloadButton,renameButton,moveButton,deleteButton,...folderButtons]:[uploadButton,uploadFolder,createButton]){
    if(action&&!action.hidden&&!action.disabled)item(action.textContent,()=>action.click());
   }
   item(caption('refresh'),()=>refreshButton.click());
   menu.addEventListener('keydown',event=>{
    event.stopPropagation();const at=items.indexOf(doc.activeElement);
    const to={ArrowUp:(at+items.length-1)%items.length,ArrowDown:(at+1)%items.length,Home:0,End:items.length-1}[event.key];
    if(Number.isInteger(to)){event.preventDefault();items[to].focus();}
    else if(event.key==='Enter'||event.key===' '){event.preventDefault();items[at]?.click();}
    else if(event.key==='Escape'||event.key==='Tab'){event.preventDefault();hideMenu();focusList();}
   });
   dialog.append(menu);
   const rect=dialog.getBoundingClientRect?.(),at=anchor.getBoundingClientRect?.();
   if(rect?.width&&at){
    const x=(e.type==='contextmenu'&&e.clientX?e.clientX:at.left)-rect.left,y=(e.type==='contextmenu'&&e.clientY?e.clientY:at.bottom)-rect.top;
    const left=Math.max(0,Math.min(dialog.clientWidth-menu.offsetWidth,x*dialog.offsetWidth/rect.width));
    const top=Math.max(0,Math.min(dialog.clientHeight-menu.offsetHeight,y*dialog.offsetHeight/rect.height));
    Object.assign(menu.style,{left:left+'px',top:top+'px'});
   }
   items[0].focus();
  }
  list.addEventListener('contextmenu',e=>{if(!e.target?.closest?.('[data-local-files-details]'))context(e);});
  // Files dropped anywhere on the window are added; the page itself never opens a dropped file.
  let over=0;const dragging=e=>[...(e.dataTransfer?.types??[])].includes('Files');
  overlay.addEventListener('dragenter',e=>{if(!dragging(e))return;e.preventDefault();if(!canUpload())return;over++;show(dropIdle,false);show(dropOver,true);drop.style.background='#ffffe1';});
  overlay.addEventListener('dragover',e=>{if(!dragging(e))return;e.preventDefault();e.dataTransfer.dropEffect=p.busy||!canUpload()?'none':'copy';});
  const calm=()=>{over=0;show(dropOver,false);dropIdle.style.visibility='';drop.style.background='';};
  overlay.addEventListener('dragleave',e=>{if(dragging(e)&&--over<=0)calm();});
  overlay.addEventListener('drop',dropFiles);
  function dropFiles(e){
   if(!dragging(e))return;e.preventDefault();calm();if(!alive()||p.busy||!canUpload())return;
   const files=droppedFiles(e.dataTransfer);if(files.length)void add(files);
  }
  function enable(){for(const {element,allowed}of controls)element.disabled=p.busy||!allowed();dialog.setAttribute('aria-busy',String(p.busy));const focused=doc.activeElement;if(alive()&&(!focused||focused===doc.body||!focused.isConnected||focused.disabled&&dialog.contains(focused)))dialog.focus();}
  function message(text){status.textContent=text;status.style.color='';}
  // Why Reload game cannot be pressed now ('' when it can).
  function reloadWhy(){return typeof restart!=='function'?t('localFiles.reload.unavailable'):!running()?t('localFiles.reload.notRunning'):p.busy?t(p.adding?'localFiles.reload.adding':'localFiles.reload.busy'):p.question?t('localFiles.reload.question'):p.renaming?t('localFiles.reload.renaming'):'';}
  // Reload game: the game saves, closes and starts again (restart). What the window shows goes with it (the folder, the
  // chosen row, where both lists are scrolled, what happened to the files added last), so that it opens again as it was.
  async function reload(){
   if(!alive()||reloadWhy())return;
   const place={folder:p.folder,...(p.subfolder?{subfolder:p.subfolder}:{}),chosen:p.chosen,list:Math.round(list.scrollTop),folders:Math.round(folders.scrollTop),results:p.results.slice(-LOCAL_FILES_RESULTS_KEPT).map(({kind,name,text,code,folder,ready})=>({kind,name,text,code,folder,ready}))};
   p.busy=true;render();try{await restart(place);}catch(reason){try{onError(reason);}catch{}}finally{if(alive()){p.busy=false;render();}}
  }
  function refuse(reason){status.textContent=refusal(reason,t);status.style.color='#a00000';status.dataset.code=typeof reason?.code==='string'?reason.code:'other';if(!(reason instanceof LocalFileError))try{onError(reason);}catch{}}
  const focusList=()=>(list.querySelector('[data-file-cursor]')??list.querySelector('[data-local-files-row],[data-file-shortcut]')??dialog).focus({preventScroll:true});
  const pause=()=>new Promise(resolve=>view.setTimeout(resolve,0));
  const refresh=async()=>{await hooks.refresh();};
  // One operation at a time; whatever happens, the lists are read again afterwards.
  async function run(work,afterRefresh=null){
   if(!alive()||p.busy||!p.store)return;p.busy=true;p.question=null;p.renaming=null;message('');delete status.dataset.code;progress.textContent=t('localFiles.progress.working');show(status,false);show(progress,true);render();let text='';
   try{text=await work()??'';}catch(reason){afterRefresh=null;if(alive())refuse(reason);}
   finally{if(alive()){p.busy=false;show(progress,false);show(status,true);try{await refresh();}catch(reason){afterRefresh=null;refuse(reason);}if(text)message(text);
    if(tree&&afterRefresh)try{afterRefresh(category());}catch(error){message(caption('changed'));try{onError(error);}catch{}}
    render();}}
  }
  let imported=null;
  function result(kind,name,text,fields={}){
   if(kind==='added')imported?.(fields.folder,name);
   p.results.push({kind,name,text,...fields});if(p.results.length>64)p.results.shift();
  }
  const refusedLine=(name,reason)=>{result('refused',name,t('localFiles.result.refused',{name,reason:refusal(reason,t)}),{code:typeof reason?.code==='string'?reason.code:'other'});if(!(reason instanceof LocalFileError))try{onError(reason);}catch{}};
  async function add(files){
   if(!canUpload())return;
   if(p.root||base(p.subfolder))navigate(listed.find(f=>f.id===p.folder)?.uploads===false?roots[0].id:p.folder);
   const start=p.folder,inside=p.subfolder,placements=[];
   const bulk=files.some(file=>file.isDirectory||file.webkitRelativePath||archive.test(file.name));
   p.adding=true;try{await run(async()=>{
    p.results=[];
    function refuseBatch(name,error){
     const code=['limit','path','encrypted','timeout','empty'].includes(error.message)?error.message:'invalid';
     const reason=t('localFiles.batch.'+code);
     result('refused',name,name?t('localFiles.result.refused',{name,reason}):reason,{code:code==='invalid'?'archive':'batch-'+code});
    }
    let rows;
    try{
     rows=bulk?await prepareFileImport(files,bounds.fileBytes,alive,refuseBatch):files.slice(0,LOCAL_FILES_AT_ONCE).map(file=>({file,path:[]}));
    }catch(error){refuseBatch('',error);return '';}
    const conflicts=[];
    let index=0;
    if(bulk)hooks.prepareFolders?.(rows);
    for(const {path,set,folder,files:members} of importGroups(rows,hooks.acceptsDirectory?.(start))){
     if(!alive())return '';
     imported=(category,file)=>{
      const parent=category===start?inside:'';
      if(tree&&(parent||path.length))placements.push({category,file,parent,path});
     };
     if(set){
      try{await hooks.addDirectory(set,members,conflicts);}
      catch(reason){refusedLine(reason?.member?set+'/'+reason.member:set,reason);}
      index+=members.length;
      continue;
     }
     hooks.addBegin?.(members.map(file=>file.name));
     for(const file of members){
      if(!alive())return '';
      progress.textContent=t('localFiles.progress.reading',{name:file.name,index:++index,total:rows.length});await pause();
      try{
       if(file.size>bounds.fileBytes)throw new LocalFileError('too-large',String(bounds.fileBytes/MiB));
       const given=new Uint8Array(await file.arrayBuffer());
       if(!alive())return '';
       await hooks.addFile(file,given,conflicts,folder??start);
      }catch(reason){refusedLine(file.name,reason);}
     }
     await hooks.addEnd?.();
    }
    if(!bulk&&files.length>rows.length)result('refused','',t('localFiles.result.tooMany',{count:rows.length}),{code:'too-many'});
    if(conflicts.length)p.next={kind:'replace',conflicts};
    return '';
   },tree?()=>{
    if(p.folder!==start)p.subfolder='';
    const names=new Map();
    tree.placeImports(placements.filter(({category,file})=>{
     if(!names.has(category))names.set(category,new Set(hooks.entries(category).map(fileKey)));
     return names.get(category).delete(file);
    }));
   }:null);}finally{imported=null;p.adding=false;}
   if(alive()&&p.next){p.question=p.next;p.next=null;render();body.scrollTop=Math.max(0,panes.offsetTop-body.offsetTop-8);questionButtons.querySelector('button')?.focus();}
   else if(alive()&&p.results.length&&body.scrollHeight>body.clientHeight)body.scrollTop=Math.max(0,results.offsetTop-body.offsetTop-8);
  }
  // Puts a question over the lists, with the keyboard on its first button.
  function ask(asked){p.question=asked;render();body.scrollTop=Math.max(0,panes.offsetTop-body.offsetTop-8);questionButtons.querySelector('button')?.focus();}
  function askDelete(){
   if(group){const entries=deleteFiles();if(entries.length)hooks.askDelete(entries);return;}
   const directory=chosen();if(directory&&fixed(directory)){message(t('localFiles.readonly'));return;}
   if(directory?.directory){ask({kind:'delete',entry:directory});return;}
   if(hooks.askDelete?.()===true)return;
   const entry=chosen();if(!entry?.key||p.busy)return;p.renaming=null;
   ask({kind:'delete',entry,pets:false});
  }
  function folderChange(work){
   try{work(category());}catch(error){
    if(!p.renaming)render();
    status.textContent=t('localFiles.explorer.error.'+error.code);status.style.color='#a00000';return;
   }
   p.renaming=null;message('');render();focusList();
  }
  function askRename(create=false){
   if(p.busy||base(p.subfolder)||!create&&!can('renames'))return;
   const entry=create?{create:true,name:caption('newFolder')}:chosen();
   p.renaming=entry;render();body.scrollTop=Math.max(0,panes.offsetTop-body.offsetTop-8);
   renameInput.maxLength=create||entry.directory?80:bounds.nameLength;
   renameInput.value=create||entry.directory?entry.name:entry.name.replace(/\.[^.]+$/,'');renameInput.focus();renameInput.select();
  }
  function moveEntry(entries,id){
   if(base(id)||entries.some(entry=>fixed(entry)||entry.directory===id))return;
   folderChange(f=>{
    const folders=entries.filter(entry=>entry.directory).map(entry=>entry.directory);
    const names=entries.filter(entry=>!entry.directory).map(fileKey);
    f.moveMany(folders,names,id);
    single(null);
   });
  }
  function askMove(){
   const entries=targets();if(!entries.length||entries.some(fixed)||!available())return;
   moveList.replaceChildren();const all=category().list();
   function destination(id,label){
    if(picked('directory:'+id))return;
    if(id!==p.subfolder){const item=node('option',label);item.value=id;moveList.append(item);}
    for(const child of all)if(child.parent===id)destination(child.id,label+' / '+child.name);
   }
   destination('',folderName(p.folder));if(!moveList.children.length)return;
   moveList.value=moveList.children[0].value;p.renaming={moving:entries};render();moveList.focus();
  }
  // The drag payload never contains a path or file. Only a row from this open category can be placed.
  let dragged=null;
  function dropTarget(element,id){
   if(!tree||linked()||base(id))return;
   element.addEventListener('dragover',e=>{
    if((dragged||canUpload()&&dragging(e))&&available()&&!p.busy){
     e.preventDefault();e.dataTransfer.dropEffect=dragged?'move':'copy';element.dataset.fileTarget='true';
    }
   });
   element.addEventListener('dragleave',()=>{delete element.dataset.fileTarget;});
   element.addEventListener('drop',e=>{
    delete element.dataset.fileTarget;
    if(!available()||p.busy)return;
    if(!dragged){
     if(canUpload()&&dragging(e)){e.stopPropagation();navigate(p.folder,id);dropFiles(e);}
     return;
    }
    e.preventDefault();e.stopPropagation();const entries=dragged;dragged=null;moveEntry(entries,id);
   });
  }
  function answer(yes){
   const q=p.question;if(!q||p.busy)return;p.question=null;
   if(q.kind==='delete'){if(!yes){render();focusList();return;}
    if(q.entries){
     void run(async()=>{
      const deleted=[];
      p.results=[];
      for(const entry of q.entries){
       if(!alive())break;
       const name=fileKey(entry);
       try{
        const text=await hooks.remove({entry});
        deleted.push(name);result('deleted',name,text);
       }catch(reason){
        result('refused',name,t('localFiles.result.notDeleted',{name,reason:refusal(reason,t)}),{code:reason?.code??'other'});
        if(!(reason instanceof LocalFileError))try{onError(reason);}catch{}
       }
      }
      // Keep the completed removals even if the window closed during the last save.
      if(p.subfolder&&deleted.length)try{category().moveMany([],deleted,'');}
      catch(error){try{onError(error);}catch{}return caption('changed');}
      return t('localFiles.done.deletedSelection',{deleted:deleted.length,count:q.entries.length});
     }).then(()=>{if(alive())focusList();});
     return;
    }
    if(q.entry.directory){folderChange(f=>f.remove(q.entry.directory));return;}
    let confirm;
    void run(async()=>{
     const result=await hooks.remove(q);
     if(result?.confirm)confirm=result.confirm;
     else return result;
    },f=>{if(confirm)p.question=confirm;else f.removeFile(fileKey(q.entry));}).then(()=>{
     if(alive()){if(p.question)ask(p.question);else focusList();}
    });return;}
   void run(async()=>{for(const c of q.conflicts){if(!yes){result('skipped',c.found.name,t('localFiles.result.skipped',{name:c.found.name}),{code:'skipped'});continue;}
    try{await hooks.keep(c.found,true);}catch(reason){result('refused',c.found.name,t('localFiles.result.refused',{name:c.found.name,reason:refusal(reason,t)}),{code:typeof reason?.code==='string'?reason.code:'other'});}}return'';}).then(()=>{if(alive())focusList();});
  }
  async function rename(){
   const entry=p.renaming;if(!entry)return;const typed=renameInput.value.trim(),folder=p.folder;
   if(entry.moving){moveEntry(entry.moving,moveList.value);return;}
   if(entry.create||entry.directory){
    folderChange(f=>{if(entry.create)p.chosen='directory:'+f.create(p.subfolder,typed);else f.rename(entry.directory,typed);});return;
   }
   await run(async()=>hooks.rename(entry,typed,folder),f=>{
    const next=chosen();if(next)f.renameFile(fileKey(entry),fileKey(next));
   });
   if(alive())focusList();
  }
  async function save(){const entry=chosen();if(!entry?.key||typeof download!=='function'||hooks.downloads?.(p.folder)===false)return;await run(async()=>{const file=await hooks.read(entry);if(!file)throw new LocalFileError('missing');download({name:file.name,bytes:file.bytes});return file.done??t('localFiles.done.downloaded',{name:file.name});});if(alive())focusList();}
  function render(reveal=false){
   if(!alive())return;
   p.stopPreview?.();
   hideMenu();
   if(dialog.dataset.fileDrawer&&(p.renaming||p.question||p.busy))setDrawer('');
   show(drop,canUpload());
   folderButtons.forEach((control,i)=>show(control,applies(folderActions[i])));
   const focusFolders=folders.contains(doc.activeElement),focusFiles=list.contains(doc.activeElement),contents=p.root?null:category(),files=p.root?[]:hooks.entries(p.folder);
   const nested=p.root?[]:hooks.baseFolders?.(p.folder)??[];
   const link=linked(),destination=p.root?null:links.get('link/'+p.folder);
   catalog=link?[{id:p.subfolder,parent:'',name:folderName(p.folder)}]:contents?.list()??[];
   function shortcut(id,to){
    const name=folderName(to),duplicate=catalog.some(item=>!item.parent&&item.name.toLowerCase()===name.toLowerCase());
    return {id,parent:'',name:duplicate?name+' ('+folderName(p.folder)+')':name};
   }
   for(const [id,child] of children)if(!p.root&&child.parent===p.folder)
    catalog.push(shortcut(id,child.id));
   if(destination)catalog.unshift(shortcut('link/'+p.folder,destination.to));
   if(nested.length||files.some(original))catalog=[{id:'base',parent:'',name:caption('baseGame')},...nested,...catalog];
   // A packed sound folder has a breadcrumb and children, but its parent
   // keeps one movable, downloadable file with the original storage key.
   for(const entry of files)if(entry.collection)catalog.push({id:entry.collection,parent:contents?.folder(fileKey(entry))??'',name:entry.label,packed:true});
   if(!p.loaded&&p.subfolder&&!catalog.some(item=>item.id===p.subfolder)){
    // Keep a reload destination until the game's catalog arrives.
    address.replaceChildren();
   }else breadcrumbs();
   directories=catalog.filter(item=>!item.packed&&item.parent===p.subfolder).map(item=>({id:'directory:'+item.id,directory:item.id,name:item.name,status:'folder',files:[]}));
   const rows=[...directories],parents=new Map(catalog.map(item=>[item.id,item.parent])),visible=new Map(directories.map(item=>[item.directory,item]));
   for(const entry of files){
    // The link includes matching files from every subfolder. Their stored locations stay unchanged.
    if(link){if(link.matches(entry))rows.push(entry);continue;}
    let id=entry.inside??(original(entry)?entry.baseFolder??'base':contents?.folder(fileKey(entry))??'');
    if(id===p.subfolder)rows.push(entry);
    else if(hooks.folderCheck){
     while(id&&!visible.has(id))id=parents.get(id);
     if(id)visible.get(id).files.push(entry);
    }
   }
   visibleRows=rows;
   const present=new Set(rows.map(row=>row.id));
   if(p.chosen&&!present.has(p.chosen))single(null);
   if(group){
    if(p.chosen)single(p.chosen);
    else selection(new Set([...group].filter(id=>present.has(id))),cursor);
   }
   if(!present.has(cursor))cursor=null;
   if(!present.has(anchor))anchor=p.chosen;
   count.textContent=group?t('localFiles.explorer.selected',{selected:group.size,count:rows.length}):t('localFiles.explorer.items',{count:p.root?roots.length:rows.length});
   const listTop=p.scrollTo?.list??list.scrollTop,foldersTop=p.scrollTo?.folders??folders.scrollTop; //scrollTo: where a reopened window's lists were
   folders.replaceChildren();
   const home=option(caption('root'),p.root,()=>navigate(null));home.dataset.fileHome='true';folders.append(home);
   const current=p.root?null:parentFolder(),openParent=byId.get(current)?.parent??current;
   for(const f of categories){
    if(f.parent&&f.parent!==openParent)continue;
    const mine=hooks.count?.(f)??0,b=option(folderName(f.id)+(mine?' ('+mine+')':''),f.id===current,()=>navigate(f.id));
    b.dataset.localFilesFolder=f.id;
    if(f.parent)b.style.marginLeft='14px';
    if(f.id===p.folder&&!f.fixed)dropTarget(b,'');
    folders.append(b);
   }
   // A folder with expandable controls is a group of buttons. A listbox can only contain options.
   const details=p.root?null:hooks.details?.(p.folder);
   const groupedRows=Boolean(details)||rows.some(entry=>entry.preview);
   list.setAttribute('role',groupedRows?'group':'listbox');
   if(groupedRows||p.root)list.removeAttribute?.('aria-multiselectable');else list.setAttribute('aria-multiselectable','true');
   list.replaceChildren(header);list.setAttribute('aria-label',t('localFiles.files',{folder:t('localFiles.folder.'+p.folder)}));header.querySelector('[data-column=status]').textContent=t(hooks.statusColumn?.(p.folder)??'localFiles.column.status');
   for(const entry of rows){
    const selected=picked(entry.id),texts=entry.directory?[entry.name,caption('folder'),'','']:hooks.texts(entry),name=entry.directory?entry.name:hooks.rowName?.(entry)??entry.name;
    const destination=entry.directory??entry.collection;
    const b=option('',selected,event=>{
     if(!p.busy&&available()&&(multipleKey(event)||event.shiftKey)){extend(entry.id,event);return;}
     if(group&&selected&&p.ticking===entry.id){
      p.ticking=null;p.clicked=null;
      if(!p.busy)toggleGroup();
      return;
     }
     const simple=!group&&!p.question&&!p.renaming&&!p.expanded&&!p.busy;
     single(entry.id);
     const now=event.timeStamp??Date.now(),twice=p.clicked?.id===entry.id&&(event.detail===2||now-p.clicked.at<500);
     p.clicked={id:entry.id,at:now};
     if(entry.directory&&p.ticking===entry.id){
      p.clicked=null;p.ticking=null;
      if(!p.busy)toggle(entry);
      return;
     }
     if(destination&&twice){navigate(p.folder,destination);return;}
     // Keep the first click's target and scroll position through the second
     // press. Rebuilding the whole list here can move the row under the pointer.
     if(destination&&simple&&event.detail>0){
      hideMenu();
      for(const row of list.querySelectorAll('[data-local-files-row]')){
       const active=row===b;
       if(active)row.dataset.fileCursor='true';else delete row.dataset.fileCursor;
       selectFileOption(row,active,groupedRows);
      }
      enable();return;
     }
     if(destination)p.expanded=null;
     else if(details&&!p.busy&&p.ticking!==entry.id)p.expanded=p.expanded===entry.id?null:entry.id;
     if(p.question?.kind==='delete')p.question=null;p.renaming=null;
     render();const boxed=p.ticking===entry.id;p.ticking=null;
     if(!p.busy&&!destination)hooks.pressed?.(entry,{boxed,twice});
    },groupedRows);b.title=name;b.setAttribute('aria-label',t('localFiles.row',{name:texts[0],type:texts[1],size:texts[2],status:texts[3]}));
    if(entry.id===(cursor??p.chosen)){b.dataset.fileCursor='true';b.tabIndex=0;}else b.tabIndex=-1;
    b.dataset.localFilesRow=name;b.dataset.status=entry.status;b.dataset.waiting=String(entry.waiting);b.dataset.current=String(entry.current===true);b.dataset.off=String(entry.off===true);if(!entry.directory)hooks.decorate?.(b,entry);if(entry.off&&!selected)b.style.color='#808080';if(entry.failed)b.dataset.failed=entry.failed;if(!entry.preview)b.append(box(entry));appendCells(b,texts);
    if(entry.preview){
     const line=node('div');Object.assign(line.style,{display:'flex',flex:'none',gap:'1px'});
     b.style.flex='1';b.style.minWidth='0';
     line.append(hooks.previewButton(entry),b);list.append(line);
    }else list.append(b);
    b.addEventListener('contextmenu',e=>context(e,entry));
    b.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10')context(e,entry);});
    if(destination)b.dataset.fileDirectory=destination;
    if(entry.directory)dropTarget(b,entry.directory);
    if(tree&&!link&&!fixed(entry)){
     b.draggable=true;b.addEventListener('dragstart',e=>{if(!available()||p.busy){e.preventDefault();return;}dragged=picked(entry.id)?targets():[entry];if(dragged.some(fixed)){dragged=null;e.preventDefault();return;}e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('application/x-reframed-row','1');});
     b.addEventListener('dragend',()=>{dragged=null;});
    }
    const extra=!entry.directory&&details?.(entry,b,selected&&p.expanded===entry.id);
    if(extra){extra.dataset.localFilesDetails='true';list.append(extra);}
   }
   if(p.root){
    list.setAttribute('role','group');list.setAttribute('aria-label',caption('root'));list.replaceChildren();
    const grid=node('div');Object.assign(grid.style,{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(156px,100%),1fr))',gap:'4px',padding:'6px'});
    for(const folder of roots){
     const b=node('button',folderName(folder.id));b.type='button';b.dataset.fileShortcut=folder.id;
     b.addEventListener('click',()=>{navigate(folder.id);focusList();});grid.append(b);
    }
    list.append(grid);
   }else if(!rows.length){const empty=node('div',t(p.loaded?'localFiles.empty':'localFiles.loading'));empty.style.padding='2px 3px';empty.style.color='#808080';list.append(empty);}
   for(const [id,n]of notes){show(n,!p.root&&id===p.folder);if(!p.root&&id===p.folder)n.dataset.localFilesNote='true';else delete n.dataset.localFilesNote;}
   const waits=hooks.pending?.()===true;first.dataset.filePending=String(waits);show(banner,waits);show(intro,!waits);if(reloadButton){const why=reloadWhy();reloadReason.textContent=why;reloadButton.title=why;}
   const q=p.question;question.style.display=q?'flex':'none';questionButtons.replaceChildren();
   for(let i=controls.length-1;i>=0;i--)if(!controls[i].element.isConnected&&controls[i].question)controls.splice(i,1);
   if(q){
    const offer=(label,yes)=>{const b=button(label,async()=>answer(yes));controls.at(-1).question=true;questionButtons.append(b);return b;};
    if(q.kind==='delete'){questionText.textContent=q.entry?.directory?t('localFiles.explorer.deleteFolder',{name:q.entry.name}):hooks.deleteQuestion?.(q)??t('localFiles.confirm.delete',{name:q.entry.name});if(q.permanent){offer(t('localFiles.action.cancel'),false);offer(t('localFiles.action.deletePermanently'),true);}
     else{offer(t('localFiles.action.delete'),true);offer(t('localFiles.action.cancel'),false);}
    }
    else{const theirs=q.conflicts.filter(c=>c.game&&!c.mine).map(c=>c.found.name),mine=q.conflicts.filter(c=>c.mine||!c.game).map(c=>c.found.name);questionText.textContent=hooks.replaceQuestion?.(q)??[theirs.length?t('localFiles.confirm.replaceOriginal',{names:i18n.list(theirs)}):'',mine.length?t('localFiles.confirm.replaceOwn',{names:i18n.list(mine)}):''].filter(Boolean).join('\n');offer(t('localFiles.action.replace'),true);offer(t('localFiles.action.skip'),false);}
    question.dataset.kind=q.kind;
   }
   renameRow.style.display=p.renaming?'flex':'none';if(p.renaming){const label=p.renaming.moving?caption('moveTo'):p.renaming.create||p.renaming.directory?caption('name'):t('localFiles.rename.label',{name:p.renaming.name});renameInput.hidden=Boolean(p.renaming.moving);moveList.hidden=!p.renaming.moving;renameLabel.textContent=label;renameInput.setAttribute('aria-label',label);}
   results.replaceChildren();if(!p.results.length){results.textContent=t('localFiles.results.empty');results.style.color='#808080';}else results.style.color='';for(const r of p.results){const line=node('div',r.text);line.dataset.result=r.kind;line.dataset.name=r.name;if(r.code)line.dataset.code=r.code;if(r.folder)line.dataset.folder=r.folder;if(r.ready!==undefined)line.dataset.ready=String(r.ready);if(r.kind==='refused'||r.code==='pet-refused')line.style.color='#a00000';results.append(line);}
   usage.textContent=hooks.usage?.()??'';
   // The lists keep their place and show the chosen row; again two frames later, once a phone layout has resized the rows.
   // A reopened window's place (scrollTo) is applied again each frame until the list is tall enough to hold it: a phone
   // layout sizes the rows only once it has laid out the game area, which at a start can take longer.
   const put=()=>{folders.scrollTop=foldersTop;if(reveal===true)revealFolder();list.scrollTop=listTop;const shown=list.querySelector('[data-file-cursor]');if(shown){const top=shown.offsetTop-header.offsetHeight,bottom=shown.offsetTop+shown.offsetHeight+(list.querySelector('[data-local-files-details]')?.offsetHeight??0);if(top<list.scrollTop)list.scrollTop=top;else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=Math.min(top,bottom-list.clientHeight);}},drawn=++p.drawn;
   const again=()=>{if(!alive()||drawn!==p.drawn)return;put();if(p.scrollTo&&Math.abs(list.scrollTop-listTop)>1&&Date.now()<p.scrollTo.until)view.requestAnimationFrame(again);else p.scrollTo=null;};
   put();view.requestAnimationFrame(()=>view.requestAnimationFrame(again));
   if(focusFolders)folders.querySelector('[aria-selected=true]')?.focus({preventScroll:true});else if(focusFiles)focusList();
   const firstRow=list.querySelector('[data-local-files-row]');if(firstRow&&!p.chosen&&!cursor)firstRow.tabIndex=0;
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
   const aim=()=>{if(folderToggle.offsetWidth||back?.chosen&&list.querySelector('[aria-selected=true],[aria-pressed=true]'))focusList();else folders.querySelector('[aria-selected=true]')?.focus();};
   const answering=answered=>{if(!alive())return;const inert=dialog.closest('[inert]')!==null;if(inert||!answered)view.requestAnimationFrame(()=>answering(!inert));else if(doc.activeElement===dialog||!dialog.contains(doc.activeElement))aim();};
   aim();if(dialog.closest('[inert]'))answering(false);
  }
 }
 return{open,close,get isOpen(){return active!==null;}};
}
