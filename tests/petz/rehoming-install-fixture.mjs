import {authoredCurrentSave} from './native-authored-save-fixture.mjs';
import {memoryIndexedDB} from './local-files-idb-model.mjs';
import {localFileKey,openBrowserLocalFilesStore} from '../../web/petz/browser-local-files-store.js';

export function visitor(breed='Calico',{pet,definitionPath}={}){
 const thumbnail=new Uint8Array(4+40+108*80*3),d=new DataView(thumbnail.buffer);
 d.setUint32(0,thumbnail.length-4,true);d.setUint32(4,40,true);
 d.setInt32(8,108,true);d.setInt32(12,80,true);d.setUint16(16,1,true);d.setUint16(18,24,true);
 return authoredCurrentSave(pet,{breed,thumbnail,definitionPath});
}

export function fixture(limits){
 const {indexedDB,data}=memoryIndexedDB(),open=()=>openBrowserLocalFilesStore({indexedDB,limits});
 const values=new Map(),mounted=[],assignments=[],hidden=[];
 const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
 const localFiles={
  snapshot:async()=>({folders:[],hidden,mounted}),
  sync:async({folder,name})=>{mounted.push(data.files.get(localFileKey(folder,name)));return {applied:true};},
  rehomeAppearance:async request=>assignments.push(request),
 };
 return {storage,open,localFiles,data,assignments,mounted,hidden};
}
