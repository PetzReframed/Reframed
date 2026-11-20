import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeEditorAreaTable,nativeEditorAreaTables} from './native-editor-area-construction.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {createNativeAreaRegistration} from './native-area-registration.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeAreaHeadDeletion} from './native-area-head-deletion.js';
import {createNativeAreaDirectoryRefresh} from './native-area-directory-refresh.js';
import {createNativeGotoMenu} from './native-goto-menu.js';
import {createNativeEditorAreaState} from './native-editor-area-state.js';
import {createNativeEditorPage} from './native-editor-page.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeEditorOpen} from './native-editor-open.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {removeBlob,treeHostKey,verifyTreeHostRows} from './native-tree-host-options.js';

// Browser addition. Remove only a persisted custom scene, never the active
// authoring Editor or shipped Areas. Storage commits before native retirement.
export const BROWSER_EDITOR_DELETE_COMMAND=61500;
export function clearNativeEditorSavedHost(world,hostName){
 const options=createNativeCaseOptions(world);for(const suffix of ['ListSize','AlpoInfo','OnceOnly'])options.removeOption(world.global6658d0,`Host ${hostName}'s ${suffix}`);
 removeBlob(world,treeHostKey(hostName));verifyTreeHostRows(world,hostName,new Uint8Array(0));
}
export function retireNativeEditorSavedArea(world,target,manager){
 const rows=nativeOberonSceneReferences(manager.field34),count=manager.field38,index=rows.slice(0,count).findIndex(row=>row.fieldc===target);
 if(index<0||!isNativeEditorAreaTable(target.field0)||target.fielddd4!==22||target===world.global66a800||target===manager.field4.fieldc||target===manager.field14.fieldc)throw Error('Deleted playscene lost its native registry ownership.');
 const registration=createNativeAreaRegistration(world);
 for(let i=index;i<count-1;i++)registration.assign(rows[i],rows[i+1].fieldc);
 createNativeReferenceLink(world).destroy(rows[count-1],0);manager.field38=count-1;
 const head=target['field'+((target.field4.field4+4)|0).toString(16)];
 // The Area's destructor ends in ~DownloadArea, which writes the window's place s_AreaLoc 66a0c8 to the options and
 // empties it, as when the game closes. Here the game goes on and the next room places the window from it
 // (Area::ShowMyWindow, native-area-activation.js), so the place is kept.
 const place=world.global66a0c8,kept=place?[place.field0,place.field4,place.field8,place.fieldc]:null;
 createNativeAreaHeadDeletion(world).invoke(target,head,head.field0,8,1);
 if(kept)[place.field0,place.field4,place.field8,place.fieldc]=kept;
}
export function createNativeEditorDelete(world,{owns,translate}){
 const nil=x=>x===null||x===0||x===undefined;
 const nameOf=area=>{const h=nativeRuntimeMemoryFor(area),p=h.readPointer(area,0xdbc);if(nil(p))return{native:Uint8Array.of(0),name:''};const b=h.bytes(p),n=b.indexOf(0);if(n<0)throw Error('Editor deletion requires a terminated name.');return {native:b.slice(0,n+1),name:new TextDecoder('windows-1252').decode(b.subarray(0,n))};};
 function selection(area){
  if(nil(area)||area!==world.global66a800||area!==world.global66a820||!isNativeEditorAreaTable(area.field0)||area.fielddd4===22)return null;
  const name=nameOf(area);if(!name.name||!owns(name.name+'.env'))return null;
  const manager=world.global66a810,target=createNativeAreaLookup(world).find(manager,name.native);
  // Host::Init sets flag8 for the lifetime of an initialized Host; it is not
  // current-room membership. Only actual current/pending scene refs exclude it.
  if(!nil(target)&&(target===area||target===manager.field4.fieldc||target===manager.field14.fieldc||!isNativeEditorAreaTable(target.field0)||target.fielddd4!==22))return null;
  const rows=nativeOberonSceneReferences(manager.field34),index=rows.slice(0,manager.field38).findIndex(row=>row.fieldc===target);
  if(!nil(target)&&(index<0||target.field1020?.field0!==nativeEditorAreaTables(target.field0.module).head))return null;
  let hostName=String.fromCharCode(...name.native.subarray(0,-1));if(!nil(target)){const b=nativeRuntimeMemoryFor(target).bytes(target.field9),n=b.indexOf(0);if(n<0)throw Error('Editor deletion requires the original Host name.');hostName=String.fromCharCode(...b.subarray(0,n));}treeHostKey(hostName);
  return {...name,area,target,manager,hostName};
 }
 function finish(selected){
  const {area,target,manager,hostName}=selected;
  clearNativeEditorSavedHost(world,hostName);
  if(!nil(target)){
   retireNativeEditorSavedArea(world,target,manager);
  }
  createNativeAreaDirectoryRefresh(world).enumerate(world.global66a360);
  createNativeGotoMenu(world).build(world.global658868);
  // show() reads page20's name control before replacing its dialog. Clear it
  // first so that native transition cannot restore the deleted filename.
  const h=nativeRuntimeMemoryFor(area),hwnd=h.readPointer(area,0xf60),empty=Uint8Array.of(0);
  if(area.fielddd4===20&&!nil(hwnd))world.setDlgItemTextA(hwnd,0x4f5,empty);
  createNativeEditorAreaState(world).reset(area);
  const v=createNativeHeapRecordViews(h,area);v.pointers.add(0xdbc);createNativeMenuStrings(world).assignText(v.record(0xdbc,4),empty);
  createNativeEditorPage(world).show(area,0);
  createNativeEditorOpen(world).saveState(area);
  world.commitNativeEditorDeletion();
 }
 function* removeTask(area){
  const selected=selection(area);if(!selected)return false;
  const parent=nativeRuntimeMemoryFor(area).readPointer(area,0xf60);
  const answer=yield {kind:'message-box',owner:'editor-delete',cancelResult:7,parent,title:translate('editor.deleteTitle'),message:translate('editor.deleteConfirm',{name:selected.name}),flags:0x124};
  if(answer!==6)return false;
  // Modal timer delivery may have changed scene ownership. Revalidate before
  // the first mutation, including exact target identity, without retaining it.
  const current=selection(area);if(!current||current.name!==selected.name||current.target!==selected.target)return false;
  const result=yield {kind:'editor-playscene-delete',name:selected.name+'.env'};
  if(!result?.ok){yield {kind:'message-box',parent,title:translate('editor.deleteTitle'),message:translate('editor.deleteFailed',{message:result?.error??'Deletion failed.'}),flags:0x10};return false;}
  finish(selected);return true;
 }
 return {canDelete:area=>selection(area)!==null,removeTask};
}
