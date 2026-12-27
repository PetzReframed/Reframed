import {editorFileCategory} from '../../web/petz/browser-local-files-types.js';
import {createRecycleBin} from '../../web/petz/browser-recycle-bin.js';
import {fileOption,selectFileOption} from '../../web/shared/browser-file-list.js';
import {targetNames,targets} from './editor-target.js';

const dbName='petz-editor-sessions.v1';
const LEGACY_BIN_SCOPE='drafts';
export const MAX_SESSION_TITLE=80;

export function sessionBinScope(id){
 return 'drafts:'+id;
}

export function cleanSessionTitle(title){
 if(typeof title!=='string')throw Error('Enter a session name.');
 const clean=title.trim().replace(/\s+/g,' ');
 if(!clean||clean.length>MAX_SESSION_TITLE)throw Error('Session name must be 1 to '+MAX_SESSION_TITLE+' characters.');
 return clean;
}

export function nextSessionTitle(existing){
 const used=new Set(existing.map(row=>row.title.toLowerCase()));
 for(let n=1;;n++){
  const candidate='Session '+n;
  if(!used.has(candidate.toLowerCase()))return candidate;
 }
}

function makeSessionId(){
 const bytes=crypto.getRandomValues(new Uint32Array(2));
 return 'session-'+Array.from(bytes,n=>n.toString(16).padStart(8,'0')).join('');
}

function emptyState(target='reframed'){
 return {target:targets.includes(target)?target:'reframed',serial:0,assets:[]};
}

// Keep workbench sessions in IndexedDB outside the game's mounted folders and backups.
// Listing reads only lightweight metadata, never draft bytes.
export function editorSessions({indexedDB=globalThis.indexedDB}={}){
 async function access(mode,work){
  if(!indexedDB)throw Error('Workbench sessions need local storage.');
  const db=await new Promise((resolve,reject)=>{
   const open=indexedDB.open(dbName,1);
   open.onupgradeneeded=()=>{
    open.result.createObjectStore('sessions',{keyPath:'id'});
    open.result.createObjectStore('state');
    open.result.createObjectStore('meta');
   };
   open.onerror=()=>reject(open.error);
   open.onsuccess=()=>resolve(open.result);
  });
  try{
   return await new Promise((resolve,reject)=>{
    const tx=db.transaction(['sessions','state','meta'],mode);
    const sessions=tx.objectStore('sessions'),state=tx.objectStore('state'),meta=tx.objectStore('meta');
    let answer;
    tx.oncomplete=()=>resolve(answer);
    tx.onabort=()=>reject(tx.error??Error('Could not update workbench sessions.'));
    try{work(sessions,state,meta,value=>{answer=value;});}
    catch(error){tx.abort();reject(error);}
   });
  }finally{db.close();}
 }

 const sortRows=rows=>rows.sort((a,b)=>(b.updatedAt-a.updatedAt)||(b.createdAt-a.createdAt)||(a.id<b.id?-1:1));

 async function list(){
  const rows=await access('readonly',(sessions,_state,_meta,done)=>{
   const all=sessions.getAll();
   all.onsuccess=()=>done(all.result);
  });
  return sortRows(rows);
 }

 async function activeId(){
  return access('readonly',(_sessions,_state,meta,done)=>{
   const read=meta.get('active');
   read.onsuccess=()=>done(typeof read.result==='string'?read.result:null);
  });
 }

 async function setActive(id){
  return access('readwrite',(sessions,_state,meta,done)=>{
   const read=sessions.get(id);
   read.onsuccess=()=>{
    if(!read.result)throw Error('Choose an existing session.');
    meta.put(id,'active');
    done(read.result);
   };
  });
 }

 async function create({title,target='reframed',state,activate=true}={}){
  const safeTarget=targets.includes(target)?target:'reframed';
  const payload=state??emptyState(safeTarget);
  const now=Date.now();
  return access('readwrite',(sessions,states,meta,done)=>{
   const all=sessions.getAll();
   all.onsuccess=()=>{
    const label=title===undefined?nextSessionTitle(all.result):cleanSessionTitle(title);
    const row={
     id:makeSessionId(),
     title:label,
     target:targets.includes(payload.target)?payload.target:safeTarget,
     draftCount:Array.isArray(payload.assets)?payload.assets.length:0,
     createdAt:now,
     updatedAt:now
    };
    sessions.put(row);
    states.put({...payload,target:row.target},row.id);
    if(activate)meta.put(row.id,'active');
    done(row);
   };
  });
 }

 async function load(id){
  return access('readonly',(sessions,states,_meta,done)=>{
   const rowReq=sessions.get(id),stateReq=states.get(id);
   let metaRow,payload,pending=2;
   const finish=()=>{
    if(--pending)return;
    if(!metaRow)throw Error('Choose an existing session.');
    done({meta:metaRow,state:payload??emptyState(metaRow.target)});
   };
   rowReq.onsuccess=()=>{metaRow=rowReq.result;finish();};
   stateReq.onsuccess=()=>{payload=stateReq.result;finish();};
  });
 }

 async function save(id,payload,{title}={}){
  const now=Date.now();
  const safeTitle=title===undefined?undefined:cleanSessionTitle(title);
  return access('readwrite',(sessions,states,_meta,done)=>{
   const read=sessions.get(id);
   read.onsuccess=()=>{
    if(!read.result)throw Error('Choose an existing session.');
    const target=targets.includes(payload.target)?payload.target:read.result.target;
    const row={
     ...read.result,
     ...(safeTitle!==undefined?{title:safeTitle}:{}),
     target,
     draftCount:Array.isArray(payload.assets)?payload.assets.length:0,
     updatedAt:now
    };
    sessions.put(row);
    states.put({...payload,target},id);
    done(row);
   };
  });
 }

 async function rename(id,title){
  const clean=cleanSessionTitle(title);
  return access('readwrite',(sessions,_states,_meta,done)=>{
   const read=sessions.get(id);
   read.onsuccess=()=>{
    if(!read.result)throw Error('Choose an existing session.');
    const row={...read.result,title:clean};
    sessions.put(row);
    done(row);
   };
  });
 }

 const recycleBin=id=>createRecycleBin(sessionBinScope(id),{indexedDB});

 async function remove(id){
  const result=await access('readwrite',(sessions,states,meta,done)=>{
   const read=sessions.get(id),all=sessions.getAll(),active=meta.get('active');
   let found,rows,current,pending=3;
   const finish=()=>{
    if(--pending)return;
    if(!found)throw Error('Choose an existing session.');
    sessions.delete(id);
    states.delete(id);
    const remaining=sortRows(rows.filter(row=>row.id!==id));
    let nextActiveId=current===id?(remaining[0]?.id??null):current;
    if(nextActiveId&&!remaining.some(row=>row.id===nextActiveId))nextActiveId=remaining[0]?.id??null;
    if(nextActiveId)meta.put(nextActiveId,'active');
    else meta.delete('active');
    done({deleted:id,nextActiveId,remaining});
   };
   read.onsuccess=()=>{found=read.result;finish();};
   all.onsuccess=()=>{rows=all.result;finish();};
   active.onsuccess=()=>{current=active.result;finish();};
  });
  await recycleBin(id).clear();
  return result;
 }

 async function ensureActive(defaultTarget='reframed'){
  const rows=await list();
  if(!rows.length){
   const created=await create({target:defaultTarget});
   await recycleBin(created.id).migrateScope(LEGACY_BIN_SCOPE,sessionBinScope(created.id)).catch(()=>{});
   return {meta:created,state:emptyState(created.target),sessions:[created]};
  }
  const current=await activeId();
  const chosen=rows.find(row=>row.id===current)??rows[0];
  if(chosen.id!==current)await setActive(chosen.id);
  const loaded=await load(chosen.id);
  return {...loaded,sessions:rows};
 }

 async function moveItems({fromSessionId,workspace,assetIds,recycleIds,toSessionId,newSessionTitle,defaultTarget,allowSwitch,beforeCommit}={}){
  if(!fromSessionId)throw Error('Choose an existing session.');
  if((toSessionId===undefined)===(newSessionTitle===undefined))throw Error('Choose a destination session.');
  const {meta:fromRow}=await load(fromSessionId);
  let destMeta,destState,createdSession=false;
  const cleanTitle=newSessionTitle===undefined||newSessionTitle===''?undefined:cleanSessionTitle(newSessionTitle);
  if(toSessionId!==undefined){
   if(toSessionId===fromSessionId)throw Error('Choose a different destination session.');
   ({meta:destMeta,state:destState}=await load(toSessionId));
   allowSwitch?.(destMeta,destState);
  }
  if(assetIds){
   const plan=workspace.prepareMove(assetIds);
   const baseState=toSessionId!==undefined?destState:emptyState(defaultTarget??fromRow.target);
   const {state:nextDestState,moved,copiedDependencies}=await workspace.mergeMovedDrafts(plan,baseState);
   await beforeCommit?.(plan);
   if(toSessionId!==undefined){
    destMeta=await save(destMeta.id,nextDestState);
   }else{
    destMeta=await create({title:cleanTitle,target:nextDestState.target,state:nextDestState,activate:false});
    createdSession=true;
   }
   workspace.completeMove(plan.selectedIds,plan.epoch);
   const fromMeta=await save(fromSessionId,workspace.exportSession());
   return {mode:'drafts',fromMeta,destMeta,createdSession,moved,copiedDependencies};
  }
  if(recycleIds){
   const fromBin=recycleBin(fromSessionId);
   if(toSessionId===undefined){
    const available=new Set((await fromBin.list()).map(item=>item.id));
    if(recycleIds.some(id=>!available.has(id)))throw Object.assign(Error('The item is no longer in the Recycle Bin.'),{code:'missing'});
    destMeta=await create({title:cleanTitle,target:defaultTarget??fromRow.target,activate:false});
    createdSession=true;
   }
   let movedRows;
   try{
    movedRows=await fromBin.moveMany(recycleIds,sessionBinScope(destMeta.id));
   }catch(error){
    if(createdSession)await remove(destMeta.id).catch(()=>{});
    throw error;
   }
   const remainingInRecycleBin=(await fromBin.list()).length;
   return {mode:'recycle',fromMeta:fromRow,destMeta,createdSession,moved:movedRows.map(row=>({...row,folder:editorFileCategory(row.kind)})),remainingInRecycleBin};
  }
  throw Error('Choose items to move.');
 }

 return {list,activeId,setActive,create,load,save,rename,remove,recycleBin,ensureActive,moveItems};
}

function formatSessionTime(timestamp,now=Date.now()){
 const date=new Date(timestamp),current=new Date(now);
 const sameDay=date.getFullYear()===current.getFullYear()&&date.getMonth()===current.getMonth()&&date.getDate()===current.getDate();
 return sameDay
  ?date.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})
  :date.toLocaleDateString(undefined,{month:'short',day:'numeric'});
}

// Collapsible chat-style Sessions list for the AI Asset Editor sidebar.
export function editorSessionsPanel(parent,{onSelect,onCreate,onRename,onDelete}){
 const doc=parent.ownerDocument;
 function node(tag,text,cls){
  const el=doc.createElement(tag);
  if(text!==undefined)el.textContent=text;
  if(cls)el.className=cls;
  return el;
 }
 const pane=node('div',undefined,'sessions-pane');
 pane.dataset.sessionSidebar='true';
 const toggle=node('button');
 toggle.type='button';
 toggle.dataset.sessionToggle='true';
 const body=node('div',undefined,'sessions-body');
 const actions=node('div',undefined,'bar session-actions');
 actions.setAttribute('role','group');
 actions.setAttribute('aria-label','Session actions');
 function actionButton(label,handler){
  const btn=node('button',label,'nd-push');
  btn.type='button';
  btn.addEventListener('click',handler);
  actions.append(btn);
  return btn;
 }
 const createBtn=actionButton('New',()=>onCreate());
 const renameBtn=actionButton('Rename',()=>onRename());
 const deleteBtn=actionButton('Delete',()=>onDelete());
 const list=node('div',undefined,'nd-list nd-sunken nd-scroll session-list');
 list.setAttribute('role','listbox');
 list.setAttribute('aria-label','Sessions');
 body.append(actions,list);
 pane.append(toggle,body);
 parent.append(pane);

 let rows=[],activeId='',expanded=false,compact=false;
 const buttons=new Map();

 function expand(open){
  expanded=!!open;
  body.hidden=!expanded;
  toggle.setAttribute('aria-expanded',String(expanded));
  if(expanded)buttons.get(activeId)?.scrollIntoView?.({block:'nearest'});
 }
 toggle.addEventListener('click',()=>expand(!expanded));

 function resize(){
  const short=(doc.defaultView?.innerHeight??900)<760;
  if(short!==compact){compact=short;expand(!short);}
  else if(expanded)buttons.get(activeId)?.scrollIntoView?.({block:'nearest'});
 }
 expand((doc.defaultView?.innerHeight??900)>=760);
 compact=(doc.defaultView?.innerHeight??900)<760;

 function render(sessions,active){
  rows=sessions;
  activeId=active;
  buttons.clear();
  list.replaceChildren();
  const current=rows.find(row=>row.id===activeId);
  const countText=rows.length?' ('+rows.length+')':'';
  toggle.textContent='Sessions › '+(current?current.title:'None')+countText;
  renameBtn.disabled=deleteBtn.disabled=!current;
  for(const session of rows){
   const selected=session.id===activeId;
   const row=fileOption(node,'',selected,()=>{
    if(session.id!==activeId)onSelect(session.id);
    row.focus({preventScroll:true});
   });
   row.className='session-row';
   row.dataset.sessionId=session.id;
   const title=node('span',session.title,'session-name');
   const drafts=session.draftCount===1?'1 draft':session.draftCount+' drafts';
   const game=targetNames[session.target]??session.target;
   const meta=node('span',drafts+' · '+game+' · '+formatSessionTime(session.updatedAt),'session-meta');
   row.title=[session.title,drafts,game,new Date(session.updatedAt).toLocaleString()].join(' · ');
   row.append(title,meta);
   buttons.set(session.id,row);
   list.append(row);
  }
  if(expanded)buttons.get(activeId)?.scrollIntoView?.({block:'nearest'});
 }

 list.addEventListener('keydown',event=>{
  const items=[...buttons.values()],at=items.indexOf(doc.activeElement);
  if(at===-1||!items.length)return;
  const delta={ArrowDown:1,ArrowUp:-1,Home:-at,End:items.length-1-at}[event.key];
  if(!Number.isInteger(delta))return;
  event.preventDefault();
  const next=items[Math.max(0,Math.min(items.length-1,at+delta))];
  next.focus();
  if(next.dataset.sessionId!==activeId)onSelect(next.dataset.sessionId);
 });

 function setBusy(busy){
  createBtn.disabled=busy;
  renameBtn.disabled=busy||!activeId;
  deleteBtn.disabled=busy||!activeId;
  for(const row of buttons.values())row.disabled=busy;
 }

 return {render,expand,resize,setBusy,element:pane,list,buttons:{create:createBtn,rename:renameBtn,delete:deleteBtn}};
}
