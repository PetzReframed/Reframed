import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createFileList,fileListDestination,fileOption,localFilesSize,selectFileOption} from '../../web/shared/browser-file-list.js';
import {editorFileCategory,editorFileType,LOCAL_FILE_FOLDERS} from '../../web/petz/browser-local-files-types.js';
import {profile} from './editor-target.js';

const parentOf=kind=>LOCAL_FILE_FOLDERS.find(f=>f.accepts===kind)?.parent;
const matches=(folder,kind)=>folder===kind||kind!=='recycle'&&(!folder||folder===parentOf(kind));

// A folder filters the workspace. Draft IDs and links between files are
// independent of the folder and survive switching the export target.
export function editorDrafts(parent,count,preview,updateActions,onDelete){
 const {t}=createBrowserI18n(),rows=new Map(),folders=new Map(),selected=new Set();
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
 list.setAttribute('aria-multiselectable','true');
 const empty=node('div');
 empty.className='empty';
 const notice=node('div',t('localFiles.note.recycle'));
 notice.className='empty';
 list.append(header,notice,empty);
 parent.append(pane,list);
 let folder='',value='',anchor='',search='',last=0,breedsOpen=false;
 const keyOf=row=>row.dataset.assetId??('recycle-'+row.dataset.recycleId);
 const visibleRows=()=>[...rows.values()].filter(row=>!row.hidden);
 function syncSelection(){
  for(const key of [...selected]){
   const row=rows.get(key);
   if(!row||!matches(folder,row.dataset.kind))selected.delete(key);
  }
  if(value&&!selected.has(value))value=[...selected].at(-1)??'';
  if(anchor&&!rows.has(anchor))anchor='';
  for(const [key,row] of rows){
   selectFileOption(row,selected.has(key));
   row.tabIndex=key===value?0:-1;
  }
 }
 function refresh(){
  const counts=new Map();
  for(const row of rows.values()){
   const kind=row.dataset.kind;
   counts.set(kind,(counts.get(kind)??0)+1);
   const parent=parentOf(kind);
   if(parent)counts.set(parent,(counts.get(parent)??0)+1);
   row.hidden=!matches(folder,kind);
  }
  syncSelection();
  const active=rows.size-(counts.get('recycle')??0);
  for(const [kind,option] of folders){
   option.hidden=!!parentOf(kind)&&!breedsOpen;
   if(kind==='breeds')option.dataset.expanded=String(breedsOpen);
   const n=kind?counts.get(kind):active;
   option.textContent=option.dataset.label+(n?' ('+n+')':'');
   selectFileOption(option,kind===folder);
  }
  const total=folder?counts.get(folder)??0:active;
  const baseCount=t('localFiles.explorer.items',{count:total});
  count.textContent=selected.size>1?baseCount+' · '+selected.size+' selected':baseCount;
  toggle.textContent=[t('localFiles.explorer.folders'),...(parentOf(folder)?[folders.get('breeds').dataset.label]:[]),folders.get(folder).dataset.label].join(' › ');
  notice.hidden=folder!=='recycle';
  empty.hidden=total>0;
  empty.textContent=folder?'No drafts in this folder.':'Open a file or create a draft with MCP.';
  list.tabIndex=value?-1:0;
 }
 function revealFolder(){
  if(breedsOpen){
   const last=[...folders.values()].filter(option=>option.dataset.subfolder).at(-1);
   last?.scrollIntoView?.({block:'nearest'});
  }
  folders.get(folder)?.scrollIntoView?.({block:'nearest'});
 }
 function expand(open){
  tree.hidden=!open;
  toggle.setAttribute('aria-expanded',String(open));
  if(open)revealFolder();
 }
 toggle.addEventListener('click',()=>expand(tree.hidden));
 // Keep both selections in view when the window is resized.
 let compact=false;
 function resize(){
  const short=parent.ownerDocument.defaultView.innerHeight<610;
  if(short!==compact){compact=short;expand(!short);}
  else if(!tree.hidden)folders.get(folder)?.scrollIntoView?.({block:'nearest'});
  rows.get(value)?.scrollIntoView?.({block:'nearest'});
 }
 expand(true);
 resize();
 function browse(kind){
  if(kind==='breeds')breedsOpen=folder!=='breeds'||!breedsOpen;
  else if(!parentOf(kind))breedsOpen=false;
  if(kind===folder){refresh();return;}
  const leavingBin=folder==='recycle';
  folder=kind;
  const hadSelection=selected.size>0;
  let cleared=false;
  for(const key of [...selected]){
   const row=rows.get(key);
   if(!row||!matches(kind,row.dataset.kind)){selected.delete(key);cleared=true;}
  }
  if(value&&!selected.has(value))value=[...selected].at(-1)??'';
  if(!selected.size)anchor='';
  refresh();
  if(leavingBin)updateActions();
  else if((hadSelection&&cleared&&!selected.size)||kind==='recycle')preview();
  else if(cleared)updateActions();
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
    if(kind==='breeds'&&breedsOpen)revealFolder();
    if(compact&&event.detail&&kind!=='breeds'){expand(false);toggle.focus();}
   });
   if(kind)option.dataset.localFilesFolder=id;
   else option.dataset.fileHome='true';
   option.dataset.label=label;
   if(parentOf(kind))option.dataset.subfolder='true';
   option.title=files[kind]??label;
   tree.append(option);
   folders.set(kind,option);
  }
  addFolder('','','All Drafts');
  for(const {id,accepts:kind,editorKind,parent} of LOCAL_FILE_FOLDERS){
   const accepts=kind??editorKind;
   if(!Object.hasOwn(files,accepts))continue;
   if(parent&&!folders.has(parent))addFolder(parent,parent,t('localFiles.folder.'+parent));
   addFolder(accepts,id,t('localFiles.folder.'+id));
  }
  addFolder('recycle','recycle',t('localFiles.folder.recycle'));
  folder=folders.has(initialFolder)?initialFolder:'';
  breedsOpen=folder==='breeds'||!!parentOf(folder);
  const dropped=[...selected].some(key=>!matches(folder,rows.get(key)?.dataset.kind));
  if(dropped){
   for(const key of [...selected])if(!matches(folder,rows.get(key)?.dataset.kind))selected.delete(key);
   if(!selected.has(value))value=[...selected].at(-1)??'';
   if(!selected.size)anchor='';
   refresh();
   updateActions();
  }else refresh();
  revealFolder();
 }
 function select(id){
  if(value===id&&(id?selected.size===1&&selected.has(id):selected.size===0))return;
  selected.clear();
  if(id)selected.add(id);
  value=id;
  anchor=id;
  const row=rows.get(id);
  if(row&&parentOf(row.dataset.kind))breedsOpen=true;
  if(row&&!matches(folder,row.dataset.kind)){
   folder=folders.has(row.dataset.kind)?row.dataset.kind:'';
   breedsOpen=!!parentOf(folder);
  }
  refresh();
  folders.get(folder).scrollIntoView?.({block:'nearest'});
  if(row)row.scrollIntoView?.({block:'nearest'});
 }
 // Only a player selection starts a new preview. MCP placement and restored
 // drafts already have their own view.
 function choose(id,event){
  const multi=!!(event?.ctrlKey||event?.metaKey),range=!!event?.shiftKey;
  if(range&&(anchor||value)){
   const items=visibleRows(),pivot=anchor||value;
   const from=items.findIndex(row=>keyOf(row)===pivot),to=items.findIndex(row=>keyOf(row)===id);
   if(from>=0&&to>=0){
    if(!multi)selected.clear();
    for(let i=Math.min(from,to);i<=Math.max(from,to);i++)selected.add(keyOf(items[i]));
    value=id;
    refresh();
    if(folder==='recycle'||selected.size!==1)updateActions();
    else preview();
    rows.get(id)?.focus({preventScroll:true});
    return;
   }
  }
  if(multi){
   if(selected.has(id)){
    selected.delete(id);
    if(value===id)value=[...selected].at(-1)??'';
   }else{
    selected.add(id);
    value=id;
    anchor=id;
   }
   refresh();
   if(folder==='recycle'||selected.size!==1)updateActions();
   else preview();
   rows.get(value||id)?.focus({preventScroll:true});
   return;
  }
  const changed=value!==id||selected.size!==1||!selected.has(id);
  if(changed){
   selected.clear();
   selected.add(id);
   value=id;
   anchor=id;
   refresh();
   if(folder==='recycle')updateActions();
   else preview();
  }
  rows.get(id)?.focus({preventScroll:true});
 }
 function selectAll(){
  const items=visibleRows();
  if(!items.length)return;
  for(const row of items)selected.add(keyOf(row));
  if(!value||!selected.has(value))value=keyOf(items.at(-1));
  if(!anchor)anchor=keyOf(items[0]);
  refresh();
  updateActions();
 }
 function clearSelection(){
  if(!selected.size&&!value)return;
  selected.clear();
  value='';
  anchor='';
  refresh();
  if(folder==='recycle')updateActions();
  else preview();
 }
 function add({assetId,kind,name,bytes,id,size,expires}){
  const key=assetId??'recycle-'+id;
  const type=editorFileType(t,kind),length=localFilesSize(t,bytes?.length??size);
  const row=fileOption(node,'',false,event=>choose(key,event));
  row.dataset.kind=assetId?kind:'recycle';
  row.dataset.localFilesRow=name;
  appendCells(row,[name,type,length]);
  if(assetId){
   row.dataset.assetId=assetId;
   row.title=[name,assetId,type,length].join(' · ');
   // Keep the number visible even when two long names are truncated.
   const label=row.querySelector('[data-column=name]');
   label.replaceChildren(node('span',name),' ('+assetId.slice(6)+')');
  }else{
   row.dataset.recycleId=id;
   row.title=[name,type,length,'Expires '+new Date(expires).toLocaleString()].join(' · ');
  }
  rows.set(key,row);
  list.append(row);
 }
 function update(asset){
  const {assetId,kind,name,bytes,size}=asset;
  const row=rows.get(assetId);
  if(!row){add(asset);refresh();return;}
  const type=editorFileType(t,kind),length=localFilesSize(t,bytes?.length??size);
  row.dataset.kind=kind;
  row.dataset.localFilesRow=name;
  row.title=[name,assetId,type,length].join(' · ');
  const label=row.querySelector('[data-column=name]');
  label.replaceChildren(node('span',name),' ('+assetId.slice(6)+')');
  const typeCell=row.querySelector('[data-column=type]');
  if(typeCell)typeCell.textContent=type;
  const sizeCell=row.querySelector('[data-column=size]');
  if(sizeCell)sizeCell.textContent=length;
  refresh();
 }
 function setRecycled(items){
  const retained=new Set(items.map(item=>item.id));
  for(const [key,row] of rows){
   if(row.dataset.kind!=='recycle'||retained.has(row.dataset.recycleId))continue;
   row.remove();
   rows.delete(key);
   selected.delete(key);
   if(value===key)value=[...selected].at(-1)??'';
   if(anchor===key)anchor='';
  }
  for(const item of items)if(!rows.has('recycle-'+item.id))add(item);
  refresh();
  if(folder==='recycle')updateActions();
 }
 function remove(id){
  rows.get(id)?.remove();
  rows.delete(id);
  selected.delete(id);
  if(id===value)value=[...selected].at(-1)??'';
  if(id===anchor)anchor='';
  refresh();
 }
 function reset(){
  for(const [key,row] of [...rows]){
   if(row.dataset.kind==='recycle')continue;
   row.remove();
   rows.delete(key);
   selected.delete(key);
   if(value===key)value='';
   if(anchor===key)anchor='';
  }
  refresh();
 }
 const focus=()=>(rows.get(value)??list).focus({preventScroll:true});
 tree.addEventListener('keydown',event=>{
  const items=[...folders.values()].filter(item=>!item.hidden),at=items.indexOf(event.target);
  if(at===-1)return;
  const columns=items[0].offsetTop===items[1].offsetTop?2:1;
  const parent=items.indexOf(folders.get('breeds'));
  const down=breedsOpen&&at===parent?1:columns;
  const up=breedsOpen&&at>parent?Math.min(at-parent,columns):columns;
  const delta={ArrowDown:down,ArrowUp:-up,ArrowLeft:-1,ArrowRight:1,Home:-at,End:items.length-1-at}[event.key];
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
  if((event.ctrlKey||event.metaKey)&&!event.altKey&&event.key.toLowerCase()==='a'){
   event.preventDefault();
   selectAll();
   return;
  }
  if((event.key==='Delete'||event.key==='Backspace')&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&selected.size&&onDelete){
   event.preventDefault();
   onDelete();
   return;
  }
  if(!rows.size||event.metaKey||event.ctrlKey||event.altKey||event.isComposing)return;
  const items=visibleRows(),at=items.indexOf(rows.get(value));
  let to=fileListDestination(event.key,list,header,items,at);
  if(event.key.length===1&&event.key!==' '){
   search=(event.timeStamp-last<800?search:'')+event.key.toLowerCase();
   last=event.timeStamp;
   to=items.findIndex(row=>row.dataset.localFilesRow.toLowerCase().startsWith(search));
  }else search='';
  if(to<0)return;
  event.preventDefault();
  choose(keyOf(items[to]),event.shiftKey?{shiftKey:true}:undefined);
 });
 const location=kind=>[t('localFiles.title'),...[parentOf(kind),editorFileCategory(kind),'editor'].filter(Boolean).map(id=>t('localFiles.folder.'+id))].join(' → ');
 // A discarded item has no active draft ID and cannot be passed to a tool.
 return {
  location,
  get value(){return folder==='recycle'?'':value;},
  get recycled(){return folder==='recycle'?rows.get(value)?.dataset.recycleId:undefined;},
  get selectedValues(){return folder==='recycle'?[]:[...selected].filter(key=>rows.get(key)?.dataset.assetId);},
  get selectedRecycled(){return folder==='recycle'?[...selected].map(key=>rows.get(key)?.dataset.recycleId).filter(Boolean):[];},
  get visibleCount(){return visibleRows().length;},
  get recycledCount(){let n=0;for(const row of rows.values())if(row.dataset.kind==='recycle')n++;return n;},
  get allVisibleSelected(){const items=visibleRows();return items.length>0&&items.every(row=>selected.has(keyOf(row)));},
  get folder(){return folder;},
  add,update,select,remove,reset,selectAll,clearSelection,setTarget,setRecycled,focus,element:list,resize
 };
}
