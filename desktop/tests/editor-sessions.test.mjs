import assert from 'node:assert/strict';
import test from 'node:test';
import {playsceneWave} from '../../tests/petz/playscene-fixture.mjs';
import {visitor} from '../../tests/petz/rehoming-install-fixture.mjs';
import {localFilesDocument,shownText} from '../../tests/shared/local-files-window-dom.mjs';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {createRecycleBin} from '../../web/petz/browser-recycle-bin.js';
import {editorSessions,editorSessionsPanel,sessionBinScope} from '../src/editor-sessions.js';
import {createWorkspace} from '../src/editor-workspace.js';

// Multi-database in-memory IndexedDB model supporting keyPath and out-of-line stores.
function multiMemoryIndexedDB(){
 const dbs=new Map();
 function ensureDb(name){
  let record=dbs.get(name);
  if(!record){record={stores:new Map(),keyPaths:new Map(),made:false};dbs.set(name,record);}
  const db={
   createObjectStore(storeName,options={}){
    record.made=true;
    if(!record.stores.has(storeName))record.stores.set(storeName,new Map());
    record.keyPaths.set(storeName,options.keyPath??null);
   },
   close(){},
   transaction(names,mode){
    const list=Array.isArray(names)?names:[names];
    const draft=new Map(list.map(n=>[n,new Map(record.stores.get(n))]));
    const queue=[];let done=false,running=false;
    const run=()=>{
     if(running)return;
     running=true;
     queueMicrotask(function step(){
      if(done)return;
      const next=queue.shift();
      if(next){next();queueMicrotask(step);return;}
      done=true;
      if(mode==='readwrite')for(const [n,map] of draft)record.stores.set(n,map);
      tx.oncomplete?.();
     });
    };
    const ask=work=>{const request={};queue.push(()=>{request.result=work();request.onsuccess?.();});run();return request;};
    const tx={
     error:null,
     abort(){if(done)throw Error('finished');done=true;queueMicrotask(()=>tx.onabort?.());},
     objectStore(storeName){
      const map=draft.get(storeName),keyPath=record.keyPaths.get(storeName);
      const clone=value=>structuredClone(value);
      return {
       getAll:()=>ask(()=>[...map.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,v])=>clone(v))),
       get:key=>ask(()=>map.has(key)?clone(map.get(key)):undefined),
       put:(value,key)=>ask(()=>{const k=key??(keyPath?value[keyPath]:undefined);map.set(k,clone(value));return k;}),
       delete:key=>ask(()=>{map.delete(key);})
      };
     }
    };
    run();
    return tx;
   }
  };
  return {db,record};
 }
 return {
  dbs,
  indexedDB:{
   open(name){
    const request={};
    queueMicrotask(()=>{
     const {db,record}=ensureDb(name);
     request.result=db;
     if(!record.made)request.onupgradeneeded?.();
     request.onsuccess?.();
    });
    return request;
   }
  }
 };
}

const texture=['create_texture',{name:'Tile',rows:['a.','.a'],colors:{a:'#218565'},transparent:'.'}];

async function buildLinkedWorkspace(options={}){
 const events=[];
 const workspace=createWorkspace({
  templates:{palette:async()=>new Uint8Array(1024)},
  application:()=>null,pen:{clear(){}},trial:{stop(){}},
  change:(event,id)=>events.push([event,id]),
  ...options
 });
 const call=async(...args)=>JSON.parse((await workspace.invoke(...args)).content[0].text);
 return {workspace,events,call};
}

test('sessions persist drafts, links, target and serial across editor restarts',async()=>{
 const {indexedDB}=multiMemoryIndexedDB();
 const store=editorSessions({indexedDB});
 const {meta}=await store.ensureActive('reframed');
 const first=await buildLinkedWorkspace();
 const bytes=visitor();
 const {assetId:petId}=first.workspace.importPet(readLocalSavedPet(bytes).name+'.pet',bytes);
 const {assetId:soundId}=await first.call('create_sound_pack',{
  name:'Chorus',species:'cat',clips:[{name:'call.wav',wavBase64:Buffer.from(playsceneWave()).toString('base64')}]
 });
 const {assetId:paletteId}=await first.call('create_palette',{name:'Lagoon',changes:[{index:7,color:'#123456'}]});
 const linked=await first.call('pet_set_traits',{assetId:petId,soundId,paletteId});
 const loose=await first.call(...texture);
 await store.save(meta.id,first.workspace.exportSession());

 // Reopen in a brand-new workspace and session store instance using the same IndexedDB.
 const reopenedStore=editorSessions({indexedDB});
 const resumed=await reopenedStore.ensureActive('petz5');
 assert.equal(resumed.meta.id,meta.id);
 assert.equal(resumed.meta.draftCount,5);
 const second=await buildLinkedWorkspace();
 const summary=await second.workspace.loadSession(resumed.state);
 assert.equal(summary.target,'reframed');
 assert.equal(summary.count,5);
 assert.deepEqual(second.workspace.list().map(row=>row.assetId),first.workspace.list().map(row=>row.assetId));
 const traits=await second.call('pet_traits',{assetId:linked.assetId});
 assert.equal(traits.soundId,soundId);
 assert.equal(traits.paletteId,paletteId);
 assert.deepEqual(second.workspace.get(loose.assetId).bytes,first.workspace.get(loose.assetId).bytes);
 // New drafts continue past the restored serial without reusing existing IDs.
 const next=await second.call(...texture);
 assert.equal(next.assetId,'draft-6');
});

test('sessions scope Recycle Bins separately, migrate legacy drafts bin, and clean bin on session delete',async()=>{
 const {indexedDB}=multiMemoryIndexedDB();
 const filesBin=createRecycleBin('files',{indexedDB});
 const legacyBin=createRecycleBin('drafts',{indexedDB});
 await filesBin.add({name:'KeepMe.wav',kind:'music',size:12},Uint8Array.of(9));
 await legacyBin.add({name:'Legacy.bmp',kind:'texture',size:10},{target:'reframed',assets:[]});

 const store=editorSessions({indexedDB});
 const {meta:first}=await store.ensureActive('reframed');
 assert.deepEqual((await store.recycleBin(first.id).list()).map(item=>item.name),['Legacy.bmp']);
 assert.deepEqual(await legacyBin.list(),[]);

 const second=await store.create({title:'Gnome Project',target:'reframed'});
 await store.recycleBin(second.id).add({name:'Hat.bmp',kind:'texture',size:20},{target:'reframed',assets:[]});
 assert.deepEqual((await store.recycleBin(first.id).list()).map(item=>item.name),['Legacy.bmp']);
 assert.deepEqual((await store.recycleBin(second.id).list()).map(item=>item.name),['Hat.bmp']);

 // Deleting the second session deletes its per-session Recycle Bin but leaves Session 1 and File Manager untouched.
 const deleted=await store.remove(second.id);
 assert.equal(deleted.deleted,second.id);
 assert.equal(deleted.nextActiveId,first.id);
 assert.deepEqual(await store.recycleBin(second.id).list(),[]);
 assert.deepEqual((await store.recycleBin(first.id).list()).map(item=>item.name),['Legacy.bmp']);
 assert.deepEqual((await filesBin.list()).map(item=>item.name),['KeepMe.wav']);
 assert.equal(sessionBinScope(first.id),'drafts:'+first.id);
});

test('MCP recycle bin tools and bulk discard manage linked drafts safely',async()=>{
 const {indexedDB}=multiMemoryIndexedDB();
 const store=editorSessions({indexedDB});
 const {meta}=await store.ensureActive('reframed');
 const bin=store.recycleBin(meta.id);
 let workspace;
 const ctx=await buildLinkedWorkspace({
  recycle:(info,copy)=>bin.add(info,copy),
  recycleBin:{
   list:()=>bin.list(),
   restore:id=>bin.restore(id,snap=>workspace.recover(snap)),
   eraseMany:ids=>bin.eraseMany(ids),
   clear:()=>bin.clear()
  }
 });
 workspace=ctx.workspace;
 const {call}=ctx;

 const bytes=visitor();
 const {assetId:petId}=workspace.importPet(readLocalSavedPet(bytes).name+'.pet',bytes);
 const {assetId:paletteId}=await call('create_palette',{name:'Mint',changes:[{index:5,color:'#33aa77'}]});
 const {assetId:linkedPet}=await call('pet_set_traits',{assetId:petId,paletteId});
 const {assetId:tile1}=await call(...texture);
 const {assetId:tile2}=await call('create_texture',{name:'Dot',rows:['aa','aa'],colors:{a:'#112233'}});

 // Refuses upfront if an unselected draft depends on a selected draft.
 await assert.rejects(call('discard_draft',{assetIds:[paletteId,tile1]}),/Still linked/);
 assert.equal(workspace.list().length,5);

 // Selecting dependent + dependency together discards in topological order.
 await call('discard_draft',{assetIds:[paletteId,linkedPet,tile1]});
 assert.deepEqual(workspace.list().map(row=>row.assetId),[petId,tile2]);
 const recycled=await call('list_recycle_bin');
 assert.equal(recycled.length,3);
 assert.ok(recycled.every(row=>typeof row.recycleId==='string'&&typeof row.folder==='string'));

 // Restore a single item and verify it returns with fresh ID and leaves the bin.
 const tileRow=recycled.find(row=>row.name==='Tile.bmp');
 const restored=await call('restore_draft',{recycleId:tileRow.recycleId});
 assert.equal(restored.restored.length,1);
 assert.equal(restored.restored[0].name,'Tile.bmp');
 assert.equal((await call('list_recycle_bin')).length,2);

 // Permanently delete one item by recycleId, then empty the rest with all: true.
 const remaining=await call('list_recycle_bin');
 const delOne=await call('delete_recycled_draft',{recycleId:remaining[0].recycleId});
 assert.deepEqual(delOne,{deleted:1,remaining:1});
 const delAll=await call('delete_recycled_draft',{all:true});
 assert.deepEqual(delAll,{deleted:1,remaining:0});
 await assert.rejects(call('delete_recycled_draft',{all:false}),/Choose recycleId/);
});

test('MCP session tools list, create, switch, rename and delete sessions cleanly',async()=>{
 const {indexedDB}=multiMemoryIndexedDB();
 const store=editorSessions({indexedDB});
 const initial=await store.ensureActive('reframed');
 let activeId=initial.meta.id,bin=store.recycleBin(activeId),mcpConnected=true;
 const format=row=>({sessionId:row.id,title:row.title,target:row.target,draftCount:row.draftCount,createdAt:row.createdAt,updatedAt:row.updatedAt,active:row.id===activeId});
 let workspace;
 const sessionsApi={
  async current(){
   const rows=await store.list();
   const row=rows.find(r=>r.id===activeId);
   return row?{...format(row),target:workspace.exportSession().target,draftCount:workspace.list().length}:null;
  },
  async list(){
   await store.save(activeId,workspace.exportSession());
   const rows=await store.list();
   return {activeSessionId:activeId,sessions:rows.map(format)};
  },
  async create(title){
   await store.save(activeId,workspace.exportSession());
   const meta=await store.create({title,target:workspace.exportSession().target});
   activeId=meta.id;bin=store.recycleBin(activeId);
   await workspace.loadSession({target:meta.target,serial:0,assets:[]});
   return format(meta);
  },
  async switchTo(id){
   await store.save(activeId,workspace.exportSession());
   const {meta,state}=await store.load(id);
   if(mcpConnected&&state.target!==workspace.exportSession().target)throw Error('Stop MCP before switching targets.');
   await store.setActive(id);
   activeId=id;bin=store.recycleBin(id);
   await workspace.loadSession(state);
   return format(meta);
  },
  async rename(id,title){
   const meta=await store.rename(id??activeId,title);
   return format(meta);
  },
  async remove(id){
   const {remaining}=await store.remove(id);
   if(id===activeId){
    const currentTarget=workspace.exportSession().target;
    const candidate=mcpConnected?remaining.find(r=>r.target===currentTarget):remaining[0];
    const next=candidate??await store.create({target:currentTarget});
    activeId=next.id;bin=store.recycleBin(activeId);
    const loaded=await store.load(activeId);
    await workspace.loadSession(loaded.state);
   }
   const rows=await store.list();
   return {deleted:id,activeSession:format(rows.find(r=>r.id===activeId)),sessions:rows.map(format)};
  }
 };
 const ctx=await buildLinkedWorkspace({
  recycle:(info,copy)=>bin.add(info,copy),
  recycleBin:{list:()=>bin.list(),restore:id=>bin.restore(id,s=>workspace.recover(s)),eraseMany:ids=>bin.eraseMany(ids),clear:()=>bin.clear()},
  sessions:sessionsApi
 });
 workspace=ctx.workspace;
 const {call}=ctx;

 const initialTarget=await call('editor_target');
 assert.equal(initialTarget.session.sessionId,initial.meta.id);
 assert.equal(initialTarget.session.title,'Session 1');
 assert.equal(initialTarget.session.draftCount,0);
 assert.equal(initialTarget.session.active,true);

 const t1=await call(...texture);
 assert.equal((await call('editor_target')).session.draftCount,1);
 await call('rename_session',{title:'Red Gnome'});
 const created=await call('create_session',{title:'Toy Pass'});
 assert.equal(created.session.title,'Toy Pass');
 assert.deepEqual(created.drafts,[]);
 await call('create_palette',{name:'Brick',changes:[{index:2,color:'#aa2211'}]});

 const listed=await call('list_sessions');
 assert.equal(listed.sessions.length,2);
 assert.equal(listed.activeSessionId,created.session.sessionId);

 // Switch back to Red Gnome and verify its draft is intact.
 const switched=await call('switch_session',{sessionId:initial.meta.id});
 assert.equal(switched.session.title,'Red Gnome');
 assert.deepEqual(switched.drafts.map(row=>row.assetId),[t1.assetId]);

 // A Petz 4 session cannot be switched into while MCP is connected to Reframed.
 const p4=await store.create({title:'Petz 4 Legacy',target:'petz4',activate:false});
 await assert.rejects(call('switch_session',{sessionId:p4.id}),/Stop MCP/);

 // Deleting the active session switches to the next session cleanly.
 const removed=await call('delete_session',{sessionId:initial.meta.id});
 assert.equal(removed.deleted,initial.meta.id);
 assert.equal(removed.activeSession.title,'Toy Pass');
 assert.equal(removed.drafts.length,1);
});

test('MCP reports active session, targets explicit sessionId, and blocks untargeted edits after UI session switches',async()=>{
 const {indexedDB}=multiMemoryIndexedDB();
 const store=editorSessions({indexedDB});
 const first=await store.ensureActive('reframed');
 const second=await store.create({title:'Session 2',target:'reframed',activate:false});
 const third=await store.create({title:'Session 3',target:'reframed',activate:false});
 let activeId=first.meta.id,bin=store.recycleBin(activeId),trialStops=0,penActions=0;
 const switchCalls=[];
 const format=row=>({sessionId:row.id,title:row.title,target:row.target,draftCount:row.draftCount,createdAt:row.createdAt,updatedAt:row.updatedAt,active:row.id===activeId});
 let workspace;
 async function uiSwitch(id){
  await store.save(activeId,workspace.exportSession());
  const {state}=await store.load(id);
  await store.setActive(id);
  activeId=id;bin=store.recycleBin(id);
  await workspace.loadSession(state);
 }
 const sessionsApi={
  async current(){
   const rows=await store.list();
   const row=rows.find(r=>r.id===activeId);
   return row?{...format(row),target:workspace.exportSession().target,draftCount:workspace.list().length}:null;
  },
  async list(){
   await store.save(activeId,workspace.exportSession());
   const rows=await store.list();
   return {activeSessionId:activeId,sessions:rows.map(format)};
  },
  async create(title){
   await store.save(activeId,workspace.exportSession());
   const meta=await store.create({title,target:workspace.exportSession().target});
   activeId=meta.id;bin=store.recycleBin(activeId);
   await workspace.loadSession({target:meta.target,serial:0,assets:[]});
   return format(meta);
  },
  async switchTo(id,options={}){
   switchCalls.push([id,options]);
   await store.save(activeId,workspace.exportSession());
   const {meta,state}=await store.load(id);
   await store.setActive(id);
   activeId=id;bin=store.recycleBin(id);
   await workspace.loadSession(state);
   return format(meta);
  },
  async rename(id,title){
   const meta=await store.rename(id??activeId,title);
   return format(meta);
  },
  async remove(id){
   const {remaining}=await store.remove(id);
   if(id===activeId){
    const next=remaining[0]??await store.create({target:'reframed'});
    activeId=next.id;bin=store.recycleBin(activeId);
    await workspace.loadSession((await store.load(activeId)).state);
   }
   const rows=await store.list();
   return {deleted:id,activeSession:format(rows.find(r=>r.id===activeId)),sessions:rows.map(format)};
  }
 };
 const ctx=await buildLinkedWorkspace({
  templates:{palette:async()=>new Uint8Array(1024),templates:async()=>[]},
  trial:{stop(){trialStops++;}},
  onPenAction(){penActions++;},
  recycle:(info,copy)=>bin.add(info,copy),
  recycleBin:{list:()=>bin.list(),restore:id=>bin.restore(id,s=>workspace.recover(s)),eraseMany:ids=>bin.eraseMany(ids),clear:()=>bin.clear()},
  sessions:sessionsApi
 });
 workspace=ctx.workspace;
 const {call}=ctx;

 // Every session-scoped tool exposes optional sessionId; global and session-management tools do not.
 const untargeted=new Set(['editor_target','list_sessions','create_session','switch_session','rename_session','delete_session','pet_breeds','list_asset_templates','list_work_files']);
 for(const entry of workspace.tools){
  const hasSessionProp='sessionId' in entry.inputSchema.properties;
  if(['switch_session','rename_session','delete_session'].includes(entry.name))assert.equal(hasSessionProp,true,entry.name);
  else assert.equal(hasSessionProp,!untargeted.has(entry.name),entry.name);
  if(!untargeted.has(entry.name))assert.ok(!(entry.inputSchema.required??[]).includes('sessionId'),entry.name);
 }

 // Switch to Session 2 via MCP, then simulate the player clicking Session 3 in the UI.
 await call('switch_session',{sessionId:second.id});
 assert.equal(activeId,second.id);
 await uiSwitch(third.id);
 assert.equal(activeId,third.id);

 // An untargeted tool call must refuse before modifying Session 3 or touching the pen/trial.
 const stopsBefore=trialStops,penBefore=penActions;
 await assert.rejects(
  call('create_texture',{name:'Leaked',rows:['a'],colors:{a:'#112233'}}),
  err=>err.message.includes('Session 2')&&err.message.includes(second.id)&&err.message.includes('Session 3')&&err.message.includes(third.id)
 );
 await assert.rejects(call('list_drafts'),/Active session changed/);
 await assert.rejects(call('pen_clear'),/Active session changed/);
 await assert.rejects(call('rename_session',{title:'Wrong Session'}),/Active session changed/);
 assert.equal(trialStops,stopsBefore);
 assert.equal(penActions,penBefore);
 assert.deepEqual(workspace.list(),[]);

 // Global catalog tools and explicit-sessionId rename remain usable.
 await call('list_asset_templates',{kind:'toy'});
 const renamed=await call('rename_session',{sessionId:second.id,title:'Silverfish Session'});
 assert.equal(renamed.session.title,'Silverfish Session');
 assert.equal(activeId,third.id);

 // Explicit sessionId targets Session 2 automatically without touching Session 3.
 const created=await call('create_texture',{name:'Scale',rows:['a.','.a'],colors:{a:'#6a6a6a'},transparent:'.',sessionId:second.id});
 assert.equal(activeId,second.id);
 assert.deepEqual(switchCalls.at(-1),[second.id,{fromMcp:true,preview:false}]);
 assert.deepEqual((await call('list_drafts',{sessionId:second.id})).map(d=>d.assetId),[created.assetId]);
 assert.deepEqual(await call('list_drafts',{sessionId:third.id}),[]);
 assert.equal(activeId,third.id);

 // If the player deletes MCP's tracked session in the UI, untargeted calls report that it is gone.
 await call('switch_session',{sessionId:second.id});
 await sessionsApi.remove(second.id);
 assert.notEqual(activeId,second.id);
 await assert.rejects(call('list_drafts'),new RegExp(second.id+'.*no longer active'));

 // Re-syncing via editor_target or restarting MCP adopts the currently active UI session.
 const synced=await call('editor_target');
 assert.equal(synced.session.sessionId,activeId);
 assert.ok(Array.isArray(await call('list_drafts')));

 const beforeReset=activeId;
 await uiSwitch(beforeReset===first.meta.id?third.id:first.meta.id);
 workspace.resetMcpSession();
 assert.ok(Array.isArray(await call('list_drafts')));
});

test('in-flight async staging fails cleanly if another session loads before completion',async()=>{
 let releaseRecycle;
 const {workspace,call}=await buildLinkedWorkspace({
  recycle:()=>new Promise(resolve=>{releaseRecycle=resolve;})
 });
 const first=await call(...texture);
 const pendingDiscard=workspace.drop(first.assetId);
 // Loading a different session while an async discard is awaiting Recycle Bin leaves the new session intact.
 await workspace.loadSession({target:'reframed',serial:0,assets:[]});
 const inNewSession=await call('create_texture',{name:'Fresh',rows:['aa','aa'],colors:{a:'#334455'}});
 assert.equal(inNewSession.assetId,first.assetId);
 releaseRecycle();
 await pendingDiscard;
 assert.deepEqual(workspace.list().map(row=>row.name),['Fresh.bmp']);
});

test('editorSessionsPanel renders collapsible session history with New, Rename, Delete and keyboard navigation',()=>{
 const {doc,view,add}=localFilesDocument();
 view.innerHeight=900;
 const parent=add('sidebar');
 const actions=[];
 const panel=editorSessionsPanel(parent,{
  onSelect:id=>actions.push(['select',id]),
  onCreate:()=>actions.push(['create']),
  onRename:()=>actions.push(['rename']),
  onDelete:()=>actions.push(['delete'])
 });
 const now=Date.now();
 panel.render([
  {id:'s2',title:'Gnome Sculpt',target:'reframed',draftCount:4,createdAt:now-1000,updatedAt:now},
  {id:'s1',title:'Old Toy',target:'petz4',draftCount:1,createdAt:now-9000,updatedAt:now-5000}
 ],'s2');
 const toggle=parent.querySelector('[data-session-toggle]');
 assert.equal(toggle.getAttribute('aria-expanded'),'true');
 assert.equal(toggle.textContent,'Sessions › Gnome Sculpt (2)');
 const rows=parent.querySelectorAll('[data-session-id]');
 assert.equal(rows.length,2);
 assert.equal(rows[0].getAttribute('aria-selected'),'true');
 assert.match(shownText(rows[0]),/Gnome Sculpt.*4 drafts · Reframed/);
 assert.match(shownText(rows[1]),/Old Toy.*1 draft · Petz 4/);

 rows[1].click();
 panel.buttons.create.click();
 panel.buttons.rename.click();
 panel.buttons.delete.click();
 assert.deepEqual(actions,[['select','s1'],['create'],['rename'],['delete']]);

 // Collapses cleanly when toggled or when viewport height becomes short.
 toggle.click();
 assert.equal(toggle.getAttribute('aria-expanded'),'false');
 toggle.click();
 assert.equal(toggle.getAttribute('aria-expanded'),'true');
 view.innerHeight=640;
 panel.resize();
 assert.equal(toggle.getAttribute('aria-expanded'),'false');
});

test('move_drafts moves active drafts, linked closures and Recycle Bin items across existing and new sessions',async()=>{
 const {indexedDB}=multiMemoryIndexedDB();
 const store=editorSessions({indexedDB});
 const first=await store.ensureActive('reframed');
 const second=await store.create({title:'Second Bench',target:'reframed',activate:false});
 let activeId=first.meta.id,bin=store.recycleBin(activeId),mcpConnected=true;
 const format=row=>({sessionId:row.id,title:row.title,target:row.target,draftCount:row.draftCount,createdAt:row.createdAt,updatedAt:row.updatedAt,active:row.id===activeId});
 let workspace;
 const sessionsApi={
  async current(){
   const rows=await store.list();
   const row=rows.find(r=>r.id===activeId);
   return row?{...format(row),target:workspace.exportSession().target,draftCount:workspace.list().length}:null;
  },
  async list(){
   await store.save(activeId,workspace.exportSession());
   const rows=await store.list();
   return {activeSessionId:activeId,sessions:rows.map(format)};
  },
  async create(title){
   await store.save(activeId,workspace.exportSession());
   const meta=await store.create({title,target:workspace.exportSession().target});
   activeId=meta.id;bin=store.recycleBin(activeId);
   await workspace.loadSession({target:meta.target,serial:0,assets:[]});
   return format(meta);
  },
  async switchTo(id){
   await store.save(activeId,workspace.exportSession());
   const {meta,state}=await store.load(id);
   if(mcpConnected&&state.target!==workspace.exportSession().target)throw Error('Stop MCP before switching targets.');
   await store.setActive(id);
   activeId=id;bin=store.recycleBin(id);
   await workspace.loadSession(state);
   return format(meta);
  },
  rename:async(id,title)=>format(await store.rename(id??activeId,title)),
  async remove(id){
   const {remaining}=await store.remove(id);
   if(id===activeId){
    const next=remaining[0]??await store.create({target:'reframed'});
    activeId=next.id;bin=store.recycleBin(activeId);
    await workspace.loadSession((await store.load(activeId)).state);
   }
   const rows=await store.list();
   return {deleted:id,activeSession:format(rows.find(r=>r.id===activeId)),sessions:rows.map(format)};
  },
  async move({assetIds,recycleIds,toSessionId,newSessionTitle,switchTo=false}){
   await store.save(activeId,workspace.exportSession());
   const result=await store.moveItems({
    fromSessionId:activeId,
    workspace,
    assetIds,
    recycleIds,
    toSessionId,
    newSessionTitle,
    defaultTarget:workspace.exportSession().target,
    allowSwitch:(_meta,destState)=>{
     if(switchTo&&mcpConnected&&destState.target!==workspace.exportSession().target)
      throw Error('Stop MCP before switching targets.');
    }
   });
   let switched=false;
   if(switchTo){
    await sessionsApi.switchTo(result.destMeta.id);
    switched=true;
   }
   const rows=await store.list();
   const fromRow=rows.find(r=>r.id===result.fromMeta.id)??result.fromMeta;
   const toRow=rows.find(r=>r.id===result.destMeta.id)??result.destMeta;
   return result.mode==='drafts'
    ?{mode:'drafts',fromSession:format(fromRow),toSession:format(toRow),createdSession:result.createdSession,switched,moved:result.moved,copiedDependencies:result.copiedDependencies,drafts:workspace.list()}
    :{mode:'recycle',fromSession:format(fromRow),toSession:format(toRow),createdSession:result.createdSession,switched,moved:result.moved,remainingInRecycleBin:result.remainingInRecycleBin};
  }
 };
 const ctx=await buildLinkedWorkspace({
  recycle:(info,copy)=>bin.add(info,copy),
  recycleBin:{list:()=>bin.list(),restore:id=>bin.restore(id,s=>workspace.recover(s)),eraseMany:ids=>bin.eraseMany(ids),clear:()=>bin.clear()},
  sessions:sessionsApi
 });
 workspace=ctx.workspace;
 const {call}=ctx;

 // Stage two pets sharing one palette, plus two loose textures.
 const bytes=visitor();
 const {assetId:basePetA}=workspace.importPet(readLocalSavedPet(bytes).name+'.pet',bytes);
 const {assetId:basePetB}=workspace.importPet(readLocalSavedPet(bytes).name+'.pet',bytes);
 const {assetId:paletteId}=await call('create_palette',{name:'SharedMint',changes:[{index:5,color:'#33aa77'}]});
 const {assetId:linkedPetA}=await call('pet_set_traits',{assetId:basePetA,paletteId});
 const {assetId:linkedPetB}=await call('pet_set_traits',{assetId:basePetB,paletteId});
 const {assetId:texA}=await call(...texture);
 const {assetId:texB}=await call('create_texture',{name:'Check',rows:['ab','ba'],colors:{a:'#112233',b:'#445566'}});

 // Argument validation and same-session rejection.
 await assert.rejects(call('move_drafts',{toSessionId:second.id}),/Choose one of/);
 await assert.rejects(call('move_drafts',{assetId:texA,recycleId:'r1',toSessionId:second.id}),/Choose one of/);
 await assert.rejects(call('move_drafts',{assetId:texA}),/Choose toSessionId or newSessionTitle/);
 await assert.rejects(call('move_drafts',{assetId:texA,toSessionId:second.id,newSessionTitle:'Dup'}),/Choose toSessionId or newSessionTitle/);
 await assert.rejects(call('move_drafts',{assetId:texA,toSessionId:first.meta.id}),/different destination session/);

 // Refuses moving a shared dependency while unselected dependents remain in the source session.
 await assert.rejects(call('move_drafts',{assetId:paletteId,toSessionId:second.id}),/Still linked/);
 assert.equal(workspace.list().length,7);

 // Moving one pet that uses the shared palette keeps the palette in Session 1 for linkedPetB
 // while copying a remapped working palette into Second Bench alongside linkedPetA!
 const movedPet=await call('move_drafts',{assetId:linkedPetA,toSessionId:second.id});
 assert.equal(movedPet.mode,'drafts');
 assert.equal(movedPet.createdSession,false);
 assert.equal(movedPet.switched,false);
 assert.equal(movedPet.moved.length,1);
 assert.equal(movedPet.moved[0].fromAssetId,linkedPetA);
 assert.equal(movedPet.moved[0].toAssetId,'draft-2');
 assert.equal(movedPet.copiedDependencies.length,1);
 assert.equal(movedPet.copiedDependencies[0].fromAssetId,paletteId);
 assert.equal(movedPet.copiedDependencies[0].toAssetId,'draft-1');
 assert.equal(movedPet.toSession.draftCount,2);
 assert.equal(movedPet.fromSession.draftCount,6);
 // Source Recycle Bin stays empty (moving is not discarding).
 assert.deepEqual(await call('list_recycle_bin'),[]);
 // Remaining pet in Session 1 still has its shared palette intact.
 assert.equal((await call('pet_traits',{assetId:linkedPetB})).paletteId,paletteId);

 // Verify Second Bench loads cleanly and linkedPetA points to its remapped palette 'draft-1'.
 const inSecond=await call('list_drafts',{sessionId:second.id});
 assert.deepEqual(inSecond.map(d=>[d.assetId,d.kind]),[['draft-1','palette'],['draft-2','pet']]);
 assert.equal((await call('pet_traits',{assetId:'draft-2',sessionId:second.id})).paletteId,'draft-1');

 // Move both linkedPetB and paletteId together (passed dependent-first) from Session 1 into a new session with switchTo: true.
 const movedToNew=await call('move_drafts',{
  sessionId:first.meta.id,
  assetIds:[linkedPetB,paletteId],
  newSessionTitle:'Mint Archive',
  switchTo:true
 });
 assert.equal(movedToNew.createdSession,true);
 assert.equal(movedToNew.switched,true);
 assert.equal(movedToNew.toSession.title,'Mint Archive');
 assert.equal(movedToNew.copiedDependencies.length,0);
 assert.equal(movedToNew.moved.length,2);
 assert.equal(activeId,movedToNew.toSession.sessionId);
 // Because switchTo updated mcpSessionId, untargeted calls now read Mint Archive directly.
 const archiveDrafts=await call('list_drafts');
 assert.deepEqual(archiveDrafts.map(d=>d.kind),['palette','pet']);
 assert.equal((await call('pet_traits',{assetId:archiveDrafts[1].assetId})).paletteId,archiveDrafts[0].assetId);

 // Recycle Bin cross-session move: discard texA and texB in Session 1, then move one to Second Bench and one to a new session.
 await call('discard_draft',{sessionId:first.meta.id,assetIds:[texA,texB]});
 const binItems=await call('list_recycle_bin',{sessionId:first.meta.id});
 assert.equal(binItems.length,2);
 // Missing recycleId with newSessionTitle fails cleanly without leaving an orphan session behind.
 const sessionsBefore=(await call('list_sessions')).sessions.length;
 await assert.rejects(call('move_drafts',{sessionId:first.meta.id,recycleId:'missing-id',newSessionTitle:'No Orphan'}),/no longer in the Recycle Bin/);
 assert.equal((await call('list_sessions')).sessions.length,sessionsBefore);

 const movedBin=await call('move_drafts',{sessionId:first.meta.id,recycleId:binItems[0].recycleId,toSessionId:second.id});
 assert.equal(movedBin.mode,'recycle');
 assert.equal(movedBin.moved.length,1);
 assert.equal(movedBin.remainingInRecycleBin,1);
 assert.equal((await call('list_recycle_bin',{sessionId:first.meta.id})).length,1);
 const secondBin=await call('list_recycle_bin',{sessionId:second.id});
 assert.deepEqual(secondBin.map(r=>r.recycleId),[binItems[0].recycleId]);
 const restoredInSecond=await call('restore_draft',{sessionId:second.id,recycleId:binItems[0].recycleId});
 assert.equal(restoredInSecond.restored[0].name,binItems[0].name);
 assert.equal(restoredInSecond.restored[0].assetId,'draft-3');

 // Cross-target session: moving without switchTo succeeds while MCP is connected; switchTo: true refuses before moving.
 const p4=await store.create({title:'Petz 4 Bench',target:'petz4',activate:false});
 await assert.rejects(call('move_drafts',{sessionId:first.meta.id,assetId:basePetA,toSessionId:p4.id,switchTo:true}),/Stop MCP/);
 assert.ok((await call('list_drafts',{sessionId:first.meta.id})).some(d=>d.assetId===basePetA));
 const movedCross=await call('move_drafts',{sessionId:first.meta.id,assetId:basePetA,toSessionId:p4.id});
 assert.equal(movedCross.toSession.sessionId,p4.id);
 assert.equal(movedCross.toSession.draftCount,1);

 // Capacity overflow leaves source session untouched.
 const fullAssets=Array.from({length:32},(_,i)=>({...workspace.exportSession().assets[0],assetId:'draft-'+(i+1)}));
 const fullSession=await store.create({title:'Full Bench',target:'reframed',state:{target:'reframed',serial:32,assets:fullAssets},activate:false});
 await assert.rejects(call('move_drafts',{sessionId:first.meta.id,assetId:basePetB,toSessionId:fullSession.id}),/cannot hold more than 32 drafts/);
 assert.ok((await call('list_drafts',{sessionId:first.meta.id})).some(d=>d.assetId===basePetB));
});
