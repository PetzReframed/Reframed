import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createFileList,fileListDestination,fileOption,localFilesSize,selectFileOption} from '../../web/shared/browser-file-list.js';
import {editorFileCategory,editorFileType,LOCAL_FILE_FOLDERS} from '../../web/petz/browser-local-files-types.js';
import {profile} from './editor-target.js';

// A folder filters the workspace. Draft IDs and links between files are
// independent of the folder and survive switching the export target.
export function editorDrafts(parent,count,preview){
 const {t}=createBrowserI18n(),rows=new Map(),folders=new Map();
 function node(tag,text){
  const el=parent.ownerDocument.createElement(tag);
  if(text!==undefined)el.textContent=text;
  return el;
 }
 const pane=node('div'),toggle=node('button'),tree=node('div');
 pane.dataset.fileSidebar='true';
 toggle.type='button';
 tree.className='nd-list nd-scroll';
 tree.dataset.localFilesFolders='true';
 tree.setAttribute('role','listbox');
 tree.setAttribute('aria-label',t('localFiles.explorer.folders'));
 pane.append(toggle,tree);
 const {list,header,appendCells}=createFileList(node,t,[['name','1 1 0'],['type','0 0 70px'],['size','0 0 48px']]);
 list.className+=' drafts';
 list.setAttribute('aria-label','Drafts');
 const empty=node('div');
 empty.className='empty';
 list.append(header,empty);
 parent.append(pane,list);
 let folder='',value='',search='',last=0;
 function refresh(){
  const counts=new Map();
  for(const row of rows.values()){
   const kind=row.dataset.kind;
   counts.set(kind,(counts.get(kind)??0)+1);
   row.hidden=!!folder&&folder!==kind;
  }
  for(const [kind,option] of folders){
   const n=kind?counts.get(kind):rows.size;
   option.textContent=option.dataset.label+(n?' ('+n+')':'');
   selectFileOption(option,kind===folder);
  }
  const total=folder?counts.get(folder)??0:rows.size;
  count.textContent=t('localFiles.explorer.items',{count:total});
  toggle.textContent=t('localFiles.explorer.folders')+'  ›  '+folders.get(folder).dataset.label;
  empty.hidden=total>0;
  empty.textContent=folder?'No drafts in this folder.':'Open a file or create a draft with MCP.';
  list.tabIndex=value?-1:0;
 }
 function expand(open){
  tree.hidden=!open;
  toggle.setAttribute('aria-expanded',String(open));
  if(open)folders.get(folder)?.scrollIntoView?.({block:'nearest'});
 }
 toggle.addEventListener('click',()=>expand(tree.hidden));
 // A short sidebar starts with the tree folded. Keep the active row in
 // view when the pen controls change height or the window is resized.
 let compact=false;
 function resize(){
  const short=parent.ownerDocument.defaultView.innerHeight<610;
  if(short!==compact){compact=short;expand(!short);}
  rows.get(value)?.scrollIntoView?.({block:'nearest'});
 }
 expand(true);
 resize();
 function browse(kind){
  if(kind===folder)return;
  folder=kind;
  const previous=rows.get(value);
  if(previous&&kind&&previous.dataset.kind!==kind){
   select('');
   preview();
  }else refresh();
  list.scrollTop=0;
  rows.get(value)?.scrollIntoView?.({block:'nearest'});
 }
 function setTarget(game,initialFolder=folder){
  const {files}=profile(game);
  tree.replaceChildren();
  folders.clear();
  function addFolder(kind,id,label){
   const option=fileOption(node,'',false,event=>{
    browse(kind);
    if(compact&&event.detail){expand(false);toggle.focus();}
   });
   if(kind)option.dataset.localFilesFolder=id;
   else option.dataset.fileHome='true';
   option.dataset.label=label;
   option.title=kind?files[kind]:label;
   tree.append(option);
   folders.set(kind,option);
  }
  addFolder('','','All Drafts');
  for(const {id,accepts} of LOCAL_FILE_FOLDERS){
   if(Object.hasOwn(files,accepts))addFolder(accepts,id,t('localFiles.folder.'+id));
  }
  if(files.wallpaper)addFolder('wallpaper','wallpaper',t('localFiles.type.wallpaper'));
  folder=folders.has(initialFolder)?initialFolder:'';
  refresh();
  folders.get(folder).scrollIntoView?.({block:'nearest'});
 }
 function select(id){
  if(value===id)return;
  const previous=rows.get(value);
  if(previous)selectFileOption(previous,false);
  value=id;
  const row=rows.get(id);
  if(row&&folder&&row.dataset.kind!==folder){
   folder=folders.has(row.dataset.kind)?row.dataset.kind:'';
   folders.get(folder).scrollIntoView?.({block:'nearest'});
  }
  refresh();
  if(row){
   selectFileOption(row,true);
   row.scrollIntoView?.({block:'nearest'});
  }
 }
 // Only a player selection starts a new preview. MCP placement and restored
 // drafts already have their own view.
 function choose(id){
  if(value!==id){
   select(id);
   preview();
  }
  rows.get(id).focus({preventScroll:true});
 }
 function add({assetId,kind,name,bytes}){
  const type=editorFileType(t,kind),size=localFilesSize(t,bytes.length);
  const row=fileOption(node,'',false,()=>choose(assetId));
  row.dataset.assetId=assetId;
  row.dataset.kind=kind;
  row.dataset.localFilesRow=name;
  row.title=[name,assetId,type,size].join(' · ');
  appendCells(row,[name,type,size]);
  // Keep the number visible even when two long names are truncated.
  const label=row.querySelector('[data-column=name]');
  label.replaceChildren(node('span',name),' ('+assetId.slice(6)+')');
  rows.set(assetId,row);
  list.append(row);
 }
 function remove(id){
  rows.get(id).remove();
  rows.delete(id);
  if(id===value)value='';
  refresh();
 }
 const focus=()=>(rows.get(value)??list).focus({preventScroll:true});
 tree.addEventListener('keydown',event=>{
  const items=[...folders.values()],at=items.indexOf(event.target);
  if(at===-1)return;
  const columns=items[0].offsetTop===items[1].offsetTop?2:1;
  const delta={ArrowDown:columns,ArrowUp:-columns,ArrowLeft:-1,ArrowRight:1,Home:-at,End:items.length-1-at}[event.key];
  if(!Number.isInteger(delta))return;
  event.preventDefault();
  const item=items[Math.max(0,Math.min(items.length-1,at+delta))];
  item.focus();
  item.click();
 });
 list.addEventListener('keydown',event=>{
  if(event.key==='ArrowLeft'){
   event.preventDefault();
   expand(true);
   folders.get(folder).focus();
   return;
  }
  if(!rows.size||event.metaKey||event.ctrlKey||event.altKey||event.isComposing)return;
  const items=[...rows.values()].filter(row=>!row.hidden),at=items.indexOf(rows.get(value));
  let to=fileListDestination(event.key,list,header,items,at);
  if(event.key.length===1&&event.key!==' '){
   search=(event.timeStamp-last<800?search:'')+event.key.toLowerCase();
   last=event.timeStamp;
   to=items.findIndex(row=>row.dataset.localFilesRow.toLowerCase().startsWith(search));
  }else search='';
  if(to<0)return;
  event.preventDefault();
  choose(items[to].dataset.assetId);
 });
 const location=kind=>[t('localFiles.title'),t('localFiles.folder.'+editorFileCategory(kind)),t('localFiles.folder.editor')].join(' → ');
 return {location,get value(){return value;},get folder(){return folder;},add,select,remove,setTarget,focus,element:list,resize};
}
